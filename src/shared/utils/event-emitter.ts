/**
 * EventEmitter typé minimal - Zero dependency, type-safe
 * Remplace les callbacks ad-hoc par un pattern observer standard
 */

type EventMap = Record<string, unknown>;
type Listener<T> = (payload: T) => void;
type Unsubscribe = () => void;

/**
 * EventEmitter générique avec types stricts
 * @example
 * ```ts
 * interface MyEvents {
 *   'data': { value: number };
 *   'error': Error;
 * }
 * const emitter = createEventEmitter<MyEvents>();
 * emitter.on('data', ({ value }) => console.log(value));
 * emitter.emit('data', { value: 42 });
 * ```
 */
export function createEventEmitter<T extends EventMap>() {
  const listeners = new Map<keyof T, Set<Listener<any>>>();

  return {
    /**
     * S'abonner à un événement
     * @returns Fonction de désabonnement
     */
    on<K extends keyof T>(event: K, listener: Listener<T[K]>): Unsubscribe {
      const set = listeners.get(event) ?? new Set();
      set.add(listener);
      listeners.set(event, set);

      return () => this.off(event, listener);
    },

    /** S'abonner une seule fois */
    once<K extends keyof T>(event: K, listener: Listener<T[K]>): Unsubscribe {
      const wrapped: Listener<T[K]> = (payload) => {
        listener(payload);
        this.off(event, wrapped);
      };
      return this.on(event, wrapped);
    },

    /** Se désabonner */
    off<K extends keyof T>(event: K, listener: Listener<T[K]>): void {
      const set = listeners.get(event);
      if (set) {
        set.delete(listener);
        if (set.size === 0) listeners.delete(event);
      }
    },

    /** Émettre un événement */
    emit<K extends keyof T>(event: K, payload: T[K]): void {
      const set = listeners.get(event);
      if (set) {
        // Copie pour éviter problèmes si listener modifie la set pendant itération
        for (const listener of [...set]) {
          try {
            listener(payload);
          } catch (error) {
            // Log mais ne pas casser les autres listeners
            console.error(`[EventEmitter] Error in listener for "${String(event)}":`, error);
          }
        }
      }
    },

    /** Émettre de façon asynchrone (await tous les listeners) */
    async emitAsync<K extends keyof T>(event: K, payload: T[K]): Promise<void> {
      const set = listeners.get(event);
      if (set) {
        await Promise.all(
          [...set].map(async (listener) => {
            try {
              await listener(payload);
            } catch (error) {
              console.error(`[EventEmitter] Async error in listener for "${String(event)}":`, error);
            }
          })
        );
      }
    },

    /** Nombre d'écouteurs pour un événement */
    listenerCount<K extends keyof T>(event: K): number {
      return listeners.get(event)?.size ?? 0;
    },

    /** Supprimer tous les écouteurs */
    removeAllListeners<K extends keyof T>(event?: K): void {
      if (event) {
        listeners.delete(event);
      } else {
        listeners.clear();
      }
    },

    /** Vérifier s'il y a des écouteurs */
    hasListeners<K extends keyof T>(event: K): boolean {
      return (listeners.get(event)?.size ?? 0) > 0;
    },

    /** Liste des événements avec écouteurs */
    eventNames(): Array<keyof T> {
      return [...listeners.keys()];
    }
  } as const;
}

/** Type inféré pour l'emitter */
export type TypedEventEmitter<T extends EventMap> = ReturnType<typeof createEventEmitter<T>>;

// ============================================================================
// Helpers pour événements communs BLE
// ============================================================================

import type { ProgressUpdate, RawBLEMeasurement, BLEError, ConnectionState, ConnectionInfo } from '../types/ble.js';
import type { FilteredIMUData } from '../types/imu.js';

/** Événements standards du système BLE */
export interface BLESystemEvents {
  /** Progression connexion (0-100) */
  progress: ProgressUpdate;
  /** Données IMU brutes reçues */
  rawData: RawBLEMeasurement;
  /** Données IMU filtrées prêtes pour UI */
  data: FilteredIMUData;
  /** Changement d'état connexion */
  stateChange: { from: ConnectionState; to: ConnectionState; info?: ConnectionInfo };
  /** Erreur survenue */
  error: BLEError;
  /** Déconnexion (propre ou non) */
  disconnect: { reason: string; wasClean: boolean };
  /** Reconnexion en cours */
  reconnecting: { attempt: number; maxAttempts: number };
  /** Reconnexion réussie */
  reconnected: ConnectionInfo;
  /** Reconnexion échouée définitivement */
  reconnectionFailed: BLEError;
  // Index signature to satisfy EventMap constraint
  [key: string]: unknown;
}

/** Crée un emitter pré-typé pour le système BLE */
export function createBLEEventEmitter() {
  return createEventEmitter<BLESystemEvents>();
}