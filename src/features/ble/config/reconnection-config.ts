/**
 * Configuration Reconnexion Avancée
 * Politiques, backoff, circuit breaker, health checks
 */

import type { ReconnectionPolicy, ConnectionContext, BLEError, ConnectionHealth, HealthCheckConfig } from '../../../shared/types/connection';
import type { ErrorCode } from '../../../shared/types/ble';
import { DEFAULT_RECONNECTION_POLICY, BLE_TIMEOUTS } from './ble-constants';
import { executeWithRetry, createCircuitBreaker, CircuitBreakerConfig } from '../../../shared/utils/retry';
import { isBLEError, getErrorCode, BLEError } from '../../../shared/errors/ble-errors';

// Re-export HealthCheckConfig for config/index.ts
export type { HealthCheckConfig } from '../../../shared/types/connection';

// ============================================================================
// Politiques Prédéfinies
// ============================================================================

/** Politique agressive (reconnexion rapide) */
export const AGGRESSIVE_RECONNECTION_POLICY: ReconnectionPolicy = {
  ...DEFAULT_RECONNECTION_POLICY,
  maxAttempts: 10,
  baseDelayMs: 500,
  maxDelayMs: 15000,
  backoffMultiplier: 1.5,
  jitterFactor: 0.3
};

/** Politique conservative (économie batterie) */
export const CONSERVATIVE_RECONNECTION_POLICY: ReconnectionPolicy = {
  ...DEFAULT_RECONNECTION_POLICY,
  maxAttempts: 3,
  baseDelayMs: 3000,
  maxDelayMs: 60000,
  backoffMultiplier: 2,
  jitterFactor: 0.1
};

/** Politique pour arrière-plan (persistante) */
export const BACKGROUND_RECONNECTION_POLICY: ReconnectionPolicy = {
  ...DEFAULT_RECONNECTION_POLICY,
  enabled: true,
  maxAttempts: 20,
  baseDelayMs: 5000,
  maxDelayMs: 300000, // 5 min
  backoffMultiplier: 1.2,
  jitterFactor: 0.1,
  shouldReconnect: () => true // Toujours retry en background
};

// ============================================================================
// Gestionnaire de Reconnexion
// ============================================================================

export interface ReconnectionManagerOptions {
  policy: ReconnectionPolicy;
  onReconnecting: (attempt: number, maxAttempts: number, nextDelayMs: number) => void;
  onReconnected: (context: ConnectionContext) => void;
  onFailed: (error: BLEError, context: ConnectionContext) => void;
  onHealthDegraded?: (health: ConnectionHealth) => void;
  onHealthCritical?: (health: ConnectionHealth) => void;
}

export interface ReconnectionState {
  isReconnecting: boolean;
  attempt: number;
  maxAttempts: number;
  nextAttemptAt: number | null;
  lastError: BLEError | null;
  circuitBreakerState: 'closed' | 'open' | 'half-open';
}

/**
 * Gestionnaire de reconnexion intelligent avec circuit breaker
 */
export class ReconnectionManager {
  private policy: ReconnectionPolicy;
  private callbacks: ReconnectionManagerOptions;
  private state: ReconnectionState = {
    isReconnecting: false,
    attempt: 0,
    maxAttempts: 0,
    nextAttemptAt: null,
    lastError: null,
    circuitBreakerState: 'closed'
  };
  private abortController: AbortController | null = null;
  private circuitBreaker = createCircuitBreaker({
    failureThreshold: 3,
    successThreshold: 2,
    timeoutMs: 30000,
    isFailure: (error) => isBLEError(error) && error.recoverable
  });
  private healthCheckInterval: ReturnType<typeof setInterval> | null = null;
  private lastDataTimestamp = 0;

  constructor(options: ReconnectionManagerOptions) {
    this.policy = options.policy;
    this.callbacks = options;
  }

  /** État actuel */
  getState(): ReconnectionState {
    const cbStats = this.circuitBreaker.getStats();
    return {
      ...this.state,
      circuitBreakerState: cbStats.state
    };
  }

  /** Met à jour la politique */
  setPolicy(policy: Partial<ReconnectionPolicy>): void {
    this.policy = { ...this.policy, ...policy };
  }

  /** Exécute une opération avec reconnexion automatique */
  async executeWithReconnection<T>(
    operation: (context: ConnectionContext) => Promise<T>,
    context: ConnectionContext
  ): Promise<T> {
    if (!this.policy.enabled) {
      return operation(context);
    }

    this.state.isReconnecting = true;
    this.state.attempt = 0;
    this.state.maxAttempts = this.policy.maxAttempts;
    this.state.lastError = null;

    const abortController = new AbortController();
    this.abortController = abortController;

    try {
      const result = await executeWithRetry(
        async () => {
          if (abortController.signal.aborted) {
            throw new Error('Reconnection aborted');
          }

          this.state.attempt++;
          const delayMs = this.calculateDelay(this.state.attempt);

          this.callbacks.onReconnecting(this.state.attempt, this.policy.maxAttempts, delayMs);

          try {
            const value = await operation(context);
            this.circuitBreaker.execute(() => Promise.resolve(value)); // Record success
            this.state.isReconnecting = false;
            this.callbacks.onReconnected(context);
            return value;
          } catch (error) {
            this.circuitBreaker.execute(() => Promise.reject(error)); // Record failure
            throw error;
          }
        },
        {
          policy: {
            maxAttempts: this.policy.maxAttempts,
            baseDelayMs: this.policy.baseDelayMs,
            maxDelayMs: this.policy.maxDelayMs,
            backoffMultiplier: this.policy.backoffMultiplier,
            jitterFactor: this.policy.jitterFactor,
            isRetryable: (error) => this.shouldRetry(error, this.state.attempt, context)
          },
          abortSignal: abortController.signal
        }
      );

      if (result.success) return result.value!;

      // Échec définitif
      this.state.isReconnecting = false;
      this.state.lastError = result.error ?? new Error('Reconnection failed');
      this.callbacks.onFailed(this.state.lastError, context);
      throw this.state.lastError;
    } finally {
      this.abortController = null;
    }
  }

  /** Annule la reconnexion en cours */
  cancel(): void {
    this.abortController?.abort();
    this.state.isReconnecting = false;
  }

  /** Réinitialise l'état */
  reset(): void {
    this.cancel();
    this.state = {
      isReconnecting: false,
      attempt: 0,
      maxAttempts: 0,
      nextAttemptAt: null,
      lastError: null,
      circuitBreakerState: 'closed'
    };
    this.circuitBreaker.reset();
    this.stopHealthCheck();
  }

  /** Démarre le health check périodique */
  startHealthCheck(context: ConnectionContext, config?: Partial<HealthCheckConfig>): void {
    this.stopHealthCheck();

    const healthConfig: HealthCheckConfig = {
      enabled: true,
      intervalMs: BLE_TIMEOUTS.healthCheckIntervalMs,
      rssiThreshold: BLE_TIMEOUTS.rssiWarningThreshold,
      latencyThresholdMs: BLE_TIMEOUTS.latencyWarningMs,
      maxErrorRatePerMinute: 10,
      onDegraded: this.callbacks.onHealthDegraded ?? (() => {}),
      onCritical: this.callbacks.onHealthCritical ?? (() => {}),
      ...config
    };

    if (!healthConfig.enabled) return;

    this.healthCheckInterval = setInterval(() => {
      this.performHealthCheck(context, healthConfig);
    }, healthConfig.intervalMs);
  }

  /** Arrête le health check */
  stopHealthCheck(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
  }

  /** Enregistre réception de données (pour latence) */
  recordDataReceived(): void {
    this.lastDataTimestamp = Date.now();
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private calculateDelay(attempt: number): number {
    const exponentialDelay = this.policy.baseDelayMs * Math.pow(this.policy.backoffMultiplier, attempt - 1);
    const cappedDelay = Math.min(exponentialDelay, this.policy.maxDelayMs);
    const jitter = cappedDelay * this.policy.jitterFactor * Math.random();
    return Math.floor(cappedDelay + jitter);
  }

  private shouldRetry(error: unknown, attempt: number, context: ConnectionContext): boolean {
    if (!isBLEError(error)) return false;

    // Vérifier code récupérable
    if (!this.policy.recoverableCodes.includes(error.code)) return false;

    // Vérifier circuit breaker
    const cbStats = this.circuitBreaker.getStats();
    if (cbStats.state === 'open') return false;

    // Politique custom
    return this.policy.shouldReconnect(error, attempt, context);
  }

  private performHealthCheck(context: ConnectionContext, config: HealthCheckConfig): void {
    const now = Date.now();
    const health: ConnectionHealth = {
      isHealthy: true,
      rssi: null, // TODO: lire RSSI si disponible
      mtu: context.mtu,
      notificationsActive: context.characteristics.size,
      lastDataAt: this.lastDataTimestamp || null,
      latencyMs: this.lastDataTimestamp ? now - this.lastDataTimestamp : null,
      errorRate: 0 // TODO: tracker erreurs
    };

    // Vérifier dégradation
    let degraded = false;
    let critical = false;

    if (health.latencyMs !== null && health.latencyMs > config.latencyThresholdMs) {
      degraded = true;
    }

    if (health.lastDataAt && now - health.lastDataAt > config.intervalMs * 3) {
      critical = true;
    }

    health.isHealthy = !degraded && !critical;

    if (critical) {
      config.onCritical(health);
    } else if (degraded) {
      config.onDegraded(health);
    }
  }
}

// ============================================================================
// Factory
// ============================================================================

export function createReconnectionManager(
  policyName: 'default' | 'aggressive' | 'conservative' | 'background' = 'default',
  callbacks: ReconnectionManagerOptions
): ReconnectionManager {
  const policies = {
    default: DEFAULT_RECONNECTION_POLICY,
    aggressive: AGGRESSIVE_RECONNECTION_POLICY,
    conservative: CONSERVATIVE_RECONNECTION_POLICY,
    background: BACKGROUND_RECONNECTION_POLICY
  };

  return new ReconnectionManager({
    ...callbacks,
    policy: policies[policyName]
  });
}