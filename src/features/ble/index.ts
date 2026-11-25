/**
 * Feature BLE - Point d'entrée public (Facade)
 * API unifiée pour toute l'application
 */

// ============================================================================
// Configuration
// ============================================================================

export * from './config/index';

// ============================================================================
// API Transport
// ============================================================================

export {
  BLETransport,
  createBLETransport,
  getCurrentTransport,
  resetTransports,
  WebBluetoothTransport,
  MockBLETransport,
  type TransportType,
  type TransportFactoryOptions
} from './api/index';

// ============================================================================
// Model (Logique Métier)
// ============================================================================

export {
  ConnectionFSM,
  type ConnectionFSMCallbacks
} from './model/index';

export {
  ConnectionContextManager,
  createConnectionContext
} from './model/index';

export {
  DeviceSelector,
  createDeviceSelector,
  generateSelectionReport
} from './model/index';

export {
  GATTManager,
  createGATTManager
} from './model/index';

export {
  FSMReconnectionManager,
  createFSMReconnectionManager
} from './model/index';

// ============================================================================
// Lib (Signal Processing)
// ============================================================================

export {
  parseRawPayload,
  parseImuMeasurement,
  createImuSignalFilter,
  type IMUSignalFilter,
  type ParseOptions,
  type ParseResult
} from './lib/index';

// ============================================================================
// UI Components
// ============================================================================

export {
  BLEStatusIndicator,
  DevicePicker,
  ConnectionProgress,
  IMUDebugPanel
} from './ui/index';

// ============================================================================
// Types Réexportés (Convenience)
// ============================================================================

// Shared types
export type {
  UUID,
  UUID16,
  BLEDevice,
  BLEAdvertisement,
  RequestDeviceFilters,
  ScanConfig,
  ConnectionConfig,
  ConnectionState,
  ConnectionEvent,
  ConnectionInfo,
  ProgressUpdate,
  RawBLEMeasurement,
  ProgressCallback,
  RawDataCallback,
  ErrorCode,
  BLEError
} from '../../shared/types/ble';

export type {
  ParsedIMUMeasurement,
  FilteredIMUData,
  IMUFormat,
  IMUSourceType,
  Quaternion,
  IMUFilterConfig,
  CalibrationState,
  TareResult,
  IMUHistoryPoint,
  IMUVisualizationConfig
} from '../../shared/types/imu';

export type {
  ConnectionContext,
  ReconnectionPolicy,
  ReconnectionState,
  ConnectionHealth,
  HealthCheckConfig,
  CharacteristicDescriptor,
  GATTService,
  ServiceDiscoveryResult,
  CharacteristicConfigResult,
  IDeviceSelector,
  ScoredDevice,
  DeviceScoringCriteria,
  IGATTManager,
  IReconnectionManager,
  IConnectionManager
} from '../../shared/types/connection';

// ============================================================================
// High-Level Facade Functions
// ============================================================================

import type {
  ConnectionFSMCallbacks,
  ScanConfig,
  ConnectionConfig,
  ProgressCallback,
  RawDataCallback,
  ConnectionInfo,
  BLEError
} from '../../shared/types/connection';
import type { RawBLEMeasurement } from '../../shared/types/ble';
import { ConnectionFSM } from './model/connection-fsm';
import { createImuSignalFilter } from './lib/imu-signal-filter';
import { parseImuMeasurement } from './lib/parse-imu-measurement';
import type { BLETransport } from './api/transports/index';

/**
 * Options de haut niveau pour créer une connexion BLE gérée
 */
export interface BLEConnectionOptions {
  /** Configuration scan */
  scanConfig?: Partial<ScanConfig>;
  /** Configuration connexion */
  connectionConfig?: Partial<ConnectionConfig>;
  /** Callbacks FSM */
  onProgress?: ProgressCallback;
  onRawData?: RawDataCallback;
  onStateChange?: ConnectionFSMCallbacks['onStateChange'];
  onError?: ConnectionFSMCallbacks['onError'];
  onConnected?: ConnectionFSMCallbacks['onConnected'];
  onDisconnected?: ConnectionFSMCallbacks['onDisconnected'];
  /** Configuration filtre signal */
  filterConfig?: Partial<import('../config/ble-constants').IMUFilterConfig>;
  /** Transport BLE personnalisé (pour tests) */
  transport?: BLETransport;
}

/**
 * Résultat de connexion haut niveau
 */
export interface BLEConnectionResult {
  /** FSM pour contrôle fin */
  fsm: ConnectionFSM;
  /** Filtre signal IMU prêt à l'emploi */
  filter: ReturnType<typeof createImuSignalFilter>;
  /** Connexion immédiate (async) */
  connect: () => Promise<{ success: boolean; info?: ConnectionInfo; error?: BLEError }>;
  /** Déconnexion */
  disconnect: () => Promise<void>;
  /** Réinitialisation complète */
  reset: () => void;
  /** Abonnement données filtrées */
  subscribeFiltered: (listener: (data: import('../../shared/types/imu').FilteredIMUData) => void) => () => void;
}

/**
 * Crée une connexion BLE complète avec FSM + Filtre signal
 * Point d'entrée recommandé pour l'application
 */
export function createBLEConnection(options: BLEConnectionOptions = {}): BLEConnectionResult {
  const {
    scanConfig,
    connectionConfig,
    onProgress,
    onRawData,
    onStateChange,
    onError,
    onConnected,
    onDisconnected,
    filterConfig,
    transport
  } = options;

  // Créer FSM
  const fsm = new ConnectionFSM({
    onProgress,
    onData: onRawData,
    onStateChange,
    onError,
    onConnected,
    onDisconnected
  }, transport);

  // Créer filtre signal
  const filter = createImuSignalFilter(filterConfig);

  // Abonnés données filtrées
  const filteredListeners = new Set<(data: import('../../shared/types/imu').FilteredIMUData) => void>();

  // Bridge: données brutes -> filtre -> listeners filtrés
  const unsubscribeRaw = fsm.onData((rawMeasurement) => {
    const filtered = filter.process(rawMeasurement);
    if (filtered) {
      filteredListeners.forEach(l => l(filtered));
    }
  });

  // API publique simplifiée
  return {
    fsm,
    filter,
    connect: () => fsm.connect({ scanConfig, connectionConfig, onProgress, onRawData }),
    disconnect: () => fsm.disconnect(),
    reset: () => {
      fsm.reset();
      filter.reset();
    },
    subscribeFiltered: (listener) => {
      filteredListeners.add(listener);
      return () => filteredListeners.delete(listener);
    }
  };
}

/**
 * Parse une mesure brute vers format unifié (utilitaire rapide)
 */
export function parseBLEMeasurement(measurement: RawBLEMeasurement) {
  return parseImuMeasurement(measurement);
}

/**
 * Version simplifiée pour compatibilité avec l'ancien code
 * @deprecated Utiliser createBLEConnection() pour nouveaux développements
 */
export function createLegacyIMUConnectionModel() {
  console.warn('[BLE] createLegacyIMUConnectionModel is deprecated, use createBLEConnection()');

  const connection = createBLEConnection();
  let currentState: any = null;

  return {
    subscribe: (listener: (state: any) => void) => {
      const unsubState = connection.fsm.onStateChange((from, to, ctx) => {
        currentState = { ...currentState, status: to, ...ctx };
        listener(currentState);
      });
      const unsubData = connection.subscribeFiltered((data) => {
        currentState = { ...currentState, imuData: data };
        listener(currentState);
      });
      // Init
      currentState = { status: 'idle', isSupported: connection.fsm.getContext().server !== null };
      listener(currentState);
      return () => { unsubState(); unsubData(); };
    },
    getState: () => currentState,
    connect: connection.connect,
    disconnect: connection.disconnect,
    toggleConnection: async () => {
      if (currentState?.status === 'connected') {
        await connection.disconnect();
      } else {
        await connection.connect();
      }
    },
    calibrate: () => connection.filter.tare(),
    resetCalibration: () => connection.filter.resetTare(),
    isCalibrated: () => connection.filter.isCalibrated()
  };
}
