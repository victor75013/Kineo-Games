/**
 * Utilitaires Retry/Backoff génériques
 * Politiques configurables, jitter, abort signal support
 */

// AbortSignal is a global DOM type, no import needed

// ============================================================================
// Types Configuration
// ============================================================================

/** Configuration de base pour retry */
export interface RetryPolicy {
  /** Nombre max de tentatives (incluant la première) */
  maxAttempts: number;
  /** Délai initial en ms */
  baseDelayMs: number;
  /** Délai maximum en ms */
  maxDelayMs: number;
  /** Multiplicateur exponentiel */
  backoffMultiplier: number;
  /** Facteur de jitter (0-1) pour éviter thundering herd */
  jitterFactor: number;
  /** Fonction déterminant si une erreur est retryable */
  isRetryable: (error: unknown) => boolean;
  /** Callback à chaque tentative */
  onAttempt?: (attempt: number, error: unknown, nextDelayMs: number) => void;
}

/** Résultat d'une opération avec retry */
export interface RetryResult<T> {
  readonly success: boolean;
  readonly value?: T;
  readonly error?: Error;
  readonly attempts: number;
  readonly totalDurationMs: number;
}

/** Options pour executeWithRetry */
export interface RetryOptions<T> {
  /** Politique de retry (merge avec défaut) */
  policy?: Partial<RetryPolicy>;
  /** Signal d'annulation externe */
  abortSignal?: AbortSignal;
  /** Contexte pour logs */
  context?: Record<string, unknown>;
}

// ============================================================================
// Politique par défaut
// ============================================================================

/** Politique par défaut conservatrice */
export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxAttempts: 3,
  baseDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
  jitterFactor: 0.2,
  isRetryable: (error: unknown): boolean => {
    if (!error) return false;
    // Erreurs réseau, timeout, temporaires
    if (error instanceof DOMException) {
      return ['NetworkError', 'TimeoutError', 'AbortError'].includes(error.name);
    }
    // Erreurs BLE typées récupérables
    if (typeof error === 'object' && 'recoverable' in error) {
      return (error as { recoverable: boolean }).recoverable;
    }
    return false;
  }
};

/** Politique agressive pour opérations critiques */
export const AGGRESSIVE_RETRY_POLICY: RetryPolicy = {
  ...DEFAULT_RETRY_POLICY,
  maxAttempts: 5,
  baseDelayMs: 500,
  maxDelayMs: 30000,
  backoffMultiplier: 2,
  jitterFactor: 0.3
};

/** Politique pour reconnexion (longue durée) */
export const RECONNECTION_RETRY_POLICY: RetryPolicy = {
  maxAttempts: 10,
  baseDelayMs: 2000,
  maxDelayMs: 60000,
  backoffMultiplier: 1.5,
  jitterFactor: 0.25,
  isRetryable: (error: unknown): boolean => {
    if (!error) return false;
    if (error instanceof DOMException) {
      return ['NetworkError', 'NotAllowedError'].includes(error.name);
    }
    if (typeof error === 'object' && 'code' in error) {
      const code = (error as { code: string }).code;
      return ['GATT_DISCONNECTED', 'CONNECTION_FAILED', 'CONNECTION_TIMEOUT', 'SERVICE_DISCOVERY_FAILED'].includes(code);
    }
    return false;
  }
};

// ============================================================================
// Calcul délai avec jitter
// ============================================================================

/** Calcule le délai pour une tentative donnée */
export function calculateDelay(attempt: number, policy: RetryPolicy): number {
  const exponentialDelay = policy.baseDelayMs * Math.pow(policy.backoffMultiplier, attempt - 1);
  const cappedDelay = Math.min(exponentialDelay, policy.maxDelayMs);
  const jitter = cappedDelay * policy.jitterFactor * Math.random();
  return Math.floor(cappedDelay + jitter);
}

// ============================================================================
// Exécution avec Retry
// ============================================================================

/**
 * Exécute une fonction async avec politique de retry
 * @param operation Fonction à exécuter (peut lever une erreur)
 * @param options Options de retry
 * @returns Résultat avec métadonnées
 */
export async function executeWithRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions<T> = {}
): Promise<RetryResult<T>> {
  const policy: RetryPolicy = { ...DEFAULT_RETRY_POLICY, ...options.policy };
  const abortSignal = options.abortSignal;
  const context = options.context ?? {};

  const startTime = Date.now();
  let lastError: Error | undefined;
  let attempt = 0;

  // Vérifier abort initial
  if (abortSignal?.aborted) {
    const error = new Error('Aborted before start') as Error & { name: 'AbortError' };
    error.name = 'AbortError';
    return { success: false, error, attempts: 0, totalDurationMs: 0 };
  }

  // Handler abort pendant exécution
  const abortHandler = () => {
    const error = new Error('Aborted during retry') as Error & { name: 'AbortError' };
    error.name = 'AbortError';
    throw error;
  };

  abortSignal?.addEventListener('abort', abortHandler);

  try {
    while (attempt < policy.maxAttempts) {
      attempt++;

      try {
        const value = await operation();
        return {
          success: true,
          value,
          attempts: attempt,
          totalDurationMs: Date.now() - startTime
        };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Vérifier abort
        if (abortSignal?.aborted) {
          const abortError = new Error('Aborted') as Error & { name: 'AbortError' };
          abortError.name = 'AbortError';
          throw abortError;
        }

        // Dernière tentative ?
        if (attempt >= policy.maxAttempts) break;

        // Vérifier si retryable
        if (!policy.isRetryable(lastError)) break;

        // Calculer délai
        const delayMs = calculateDelay(attempt, policy);

        // Callback tentative
        if (policy.onAttempt) {
          policy.onAttempt(attempt, lastError, delayMs);
        }

        // Attendre
        await sleep(delayMs, abortSignal);
      }
    }

    // Échec après toutes tentatives
    return {
      success: false,
      error: lastError,
      attempts: attempt,
      totalDurationMs: Date.now() - startTime
    };
  } finally {
    abortSignal?.removeEventListener('abort', abortHandler);
  }
}

/**
 * Version simplifiée qui lève l'erreur finale ou retourne la valeur
 */
export async function retry<T>(
  operation: () => Promise<T>,
  policy?: Partial<RetryPolicy>
): Promise<T> {
  const result = await executeWithRetry(operation, { policy });
  if (result.success) return result.value!;
  throw result.error ?? new Error('Retry failed without error');
}

// ============================================================================
// Utilitaires Temps
// ============================================================================

/** Sleep avec support abort */
export function sleep(ms: number, abortSignal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeoutId = setTimeout(resolve, ms);

    const abortHandler = () => {
      clearTimeout(timeoutId);
      const error = new Error('Sleep aborted') as Error & { name: 'AbortError' };
      error.name = 'AbortError';
      reject(error);
    };

    abortSignal?.addEventListener('abort', abortHandler, { once: true });
  });
}

/** Timeout pour une promesse */
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage = 'Operation timed out'
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs)
    )
  ]);
}

// ============================================================================
// Circuit Breaker (pour opérations critiques)
// ============================================================================

export type CircuitState = 'closed' | 'open' | 'half-open';

export interface CircuitBreakerConfig {
  readonly failureThreshold: number;     // Échecs avant ouverture
  readonly successThreshold: number;     // Succès pour fermer (half-open)
  readonly timeoutMs: number;            // Temps avant half-open
  readonly isFailure: (error: unknown) => boolean;
}

export interface CircuitBreakerStats {
  readonly state: CircuitState;
  readonly failures: number;
  readonly successes: number;
  readonly lastFailure?: Error;
  readonly lastSuccess?: Date;
  readonly nextAttempt?: Date;
}

/**
 * Circuit Breaker pattern pour éviter d'enchaîner les échecs
 */
export function createCircuitBreaker(config: CircuitBreakerConfig) {
  let state: CircuitState = 'closed';
  let failures = 0;
  let successes = 0;
  let lastFailure: Error | undefined;
  let lastSuccess: Date | undefined;
  let nextAttempt: Date | undefined;
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const reset = () => {
    state = 'closed';
    failures = 0;
    successes = 0;
    lastFailure = undefined;
    lastSuccess = undefined;
    nextAttempt = undefined;
    if (timeoutId) clearTimeout(timeoutId);
  };

  const recordSuccess = () => {
    failures = 0;
    lastSuccess = new Date();
    if (state === 'half-open') {
      successes++;
      if (successes >= config.successThreshold) {
        state = 'closed';
        successes = 0;
      }
    }
  };

  const recordFailure = (error: Error) => {
    lastFailure = error;
    if (state === 'half-open') {
      state = 'open';
      nextAttempt = new Date(Date.now() + config.timeoutMs);
      scheduleNextAttempt();
      return;
    }
    failures++;
    if (failures >= config.failureThreshold) {
      state = 'open';
      nextAttempt = new Date(Date.now() + config.timeoutMs);
      scheduleNextAttempt();
    }
  };

  const scheduleNextAttempt = () => {
    if (timeoutId) clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      state = 'half-open';
      successes = 0;
    }, config.timeoutMs);
  };

  const execute = async <T>(operation: () => Promise<T>): Promise<T> => {
    if (state === 'open') {
      const error = new Error('Circuit breaker is open') as Error & { code: 'CIRCUIT_OPEN' };
      error.code = 'CIRCUIT_OPEN';
      throw error;
    }

    try {
      const result = await operation();
      recordSuccess();
      return result;
    } catch (error) {
      if (config.isFailure(error)) {
        recordFailure(error instanceof Error ? error : new Error(String(error)));
      }
      throw error;
    }
  };

  const getStats = (): CircuitBreakerStats => ({
    state,
    failures,
    successes,
    lastFailure,
    lastSuccess,
    nextAttempt
  });

  return {
    execute,
    getStats,
    reset,
    forceOpen: () => { state = 'open'; scheduleNextAttempt(); },
    forceClosed: () => { state = 'closed'; failures = 0; }
  };
}