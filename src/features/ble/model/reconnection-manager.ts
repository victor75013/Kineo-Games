/**
 * Reconnexion Manager - Intégré à la FSM
 * Gère la reconnexion automatique avec backoff, circuit breaker, health checks
 */

import type {
  ConnectionContext,
  ReconnectionPolicy,
  ReconnectionState,
  ConnectionHealth,
  HealthCheckConfig,
  BLEError,
  ConnectionInfo
} from '../../../shared/types/connection';
import type { UUID } from '../../../shared/types/ble';
import { ReconnectionManager as CoreReconnectionManager, createReconnectionManager } from '../config/reconnection-config';
import { isBLEError } from '../../../shared/errors/ble-errors';
import { DEFAULT_RECONNECTION_POLICY } from '../config/ble-constants';

// ============================================================================
// Types Étendus pour Intégration FSM
// ============================================================================

export interface FSMReconnectionCallbacks {
  onReconnecting: (attempt: number, maxAttempts: number, nextDelayMs: number) => void;
  onReconnected: (info: ConnectionInfo) => void;
  onFailed: (error: BLEError) => void;
  onHealthDegraded?: (health: ConnectionHealth) => void;
  onHealthCritical?: (health: ConnectionHealth) => void;
}

export interface ReconnectionOperationContext {
  deviceId: string;
  deviceName: string | null;
  targetServiceUUID: UUID;
  lastKnownConfig: any;
}

// ============================================================================
// Wrapper pour FSM
// ============================================================================

export class FSMReconnectionManager {
  private core: CoreReconnectionManager;
  private policy: ReconnectionPolicy;
  private callbacks: FSMReconnectionCallbacks;
  private operationContext: ReconnectionOperationContext | null = null;
  private reconnectOperation: (() => Promise<ConnectionInfo>) | null = null;

  constructor(callbacks: FSMReconnectionCallbacks, policy: Partial<ReconnectionPolicy> = {}) {
    this.policy = { ...DEFAULT_RECONNECTION_POLICY, ...policy };
    this.callbacks = callbacks;

    this.core = createReconnectionManager('default', {
      policy: this.policy,
      onReconnecting: (attempt, maxAttempts) => {
        const delay = this.calculateDelay(attempt);
        this.callbacks.onReconnecting(attempt, maxAttempts, delay);
      },
      onReconnected: (context) => {
        const info = this.buildConnectionInfo(context);
        this.callbacks.onReconnected(info);
      },
      onFailed: (error) => {
        this.callbacks.onFailed(error);
      },
      onHealthDegraded: callbacks.onHealthDegraded,
      onHealthCritical: callbacks.onHealthCritical
    });
  }

  /** Configure l'opération de reconnexion */
  setReconnectOperation(
    operation: () => Promise<ConnectionInfo>,
    context: ReconnectionOperationContext
  ): void {
    this.reconnectOperation = operation;
    this.operationContext = context;
  }

  /** Démarre la reconnexion */
  async startReconnection(): Promise<ConnectionInfo> {
    if (!this.reconnectOperation || !this.operationContext) {
      throw new Error('Reconnect operation not configured');
    }

    // Créer un context minimal pour le core manager
    const minimalContext: any = {
      device: { id: this.operationContext.deviceId, name: this.operationContext.deviceName },
      server: null,
      mtu: 247,
      targetService: null,
      characteristics: new Map(),
      characteristicDescriptors: new Map(),
      onProgress: null,
      onData: null,
      onDisconnected: null,
      notificationCleanups: [],
      abortController: new AbortController(),
      reconnectionAttempt: 0,
      lastKnownConfig: this.operationContext.lastKnownConfig,
      connectedAt: null,
      lastActivityAt: Date.now()
    };

    return this.core.executeWithReconnection(
      async (ctx) => {
        const result = await this.reconnectOperation!();
        // Mettre à jour le context avec les infos de connexion
        ctx.device = { ...ctx.device, name: this.operationContext!.deviceName };
        return result;
      },
      minimalContext
    );
  }

  /** Annule la reconnexion en cours */
  cancel(): void {
    this.core.cancel();
  }

  /** Réinitialise complètement */
  reset(): void {
    this.core.reset();
    this.reconnectOperation = null;
    this.operationContext = null;
  }

  /** État actuel */
  getState(): ReconnectionState {
    return this.core.getState();
  }

  /** Vérifie si une reconnexion est en cours */
  isReconnecting(): boolean {
    return this.core.getState().isReconnecting;
  }

  /** Démarre health check */
  startHealthCheck(context: ConnectionContext, config?: Partial<HealthCheckConfig>): void {
    this.core.startHealthCheck(context, config);
  }

  /** Arrête health check */
  stopHealthCheck(): void {
    this.core.stopHealthCheck();
  }

  /** Enregistre réception données */
  recordDataReceived(): void {
    this.core.recordDataReceived();
  }

  /** Met à jour la politique */
  setPolicy(policy: Partial<ReconnectionPolicy>): void {
    this.policy = { ...this.policy, ...policy };
    this.core.setPolicy(this.policy);
  }

  // ============================================================================
  // Private
  // ============================================================================

  private calculateDelay(attempt: number): number {
    const exponentialDelay = this.policy.baseDelayMs * Math.pow(this.policy.backoffMultiplier, attempt - 1);
    const cappedDelay = Math.min(exponentialDelay, this.policy.maxDelayMs);
    const jitter = cappedDelay * this.policy.jitterFactor * Math.random();
    return Math.floor(cappedDelay + jitter);
  }

  private buildConnectionInfo(context: any): ConnectionInfo {
    return {
      device: context.device,
      scanMethod: 'hybrid',
      candidatesCount: 1,
      servicesCount: context.services?.size ?? 0,
      targetServiceUUID: this.operationContext?.targetServiceUUID ?? '',
      characteristics: Array.from(context.characteristicDescriptors?.values() ?? []),
      mtu: context.mtu,
      connectedAt: Date.now()
    };
  }
}

// ============================================================================
// Factory
// ============================================================================

export function createFSMReconnectionManager(
  callbacks: FSMReconnectionCallbacks,
  policy?: Partial<ReconnectionPolicy>
): FSMReconnectionManager {
  return new FSMReconnectionManager(callbacks, policy);
}