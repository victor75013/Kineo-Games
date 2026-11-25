/**
 * Model Layer - Logique Métier BLE
 * Exports publics pour la feature BLE
 */

// FSM
export {
  ConnectionFSM,
  type ConnectionFSMCallbacks
} from './connection-fsm';

// Context
export {
  ConnectionContextManager,
  createConnectionContext
} from './connection-context';

// Device Selector
export {
  DeviceSelector,
  createDeviceSelector,
  type DeviceScoringCriteria,
  generateSelectionReport,
  groupBySignalQuality
} from './device-selector';

// GATT Manager
export {
  GATTManager,
  createGATTManager,
  type GATTManagerOptions
} from './gatt-manager';

// Reconnection Manager
export {
  FSMReconnectionManager,
  createFSMReconnectionManager,
  type FSMReconnectionCallbacks,
  type ReconnectionOperationContext
} from './reconnection-manager';

// Types réexportés pour commodité
export type {
  ConnectionState,
  ConnectionEvent,
  ConnectionContext,
  ConnectionInfo,
  ConnectionConfig,
  ScanConfig,
  ProgressUpdate,
  RawBLEMeasurement,
  ProgressCallback,
  RawDataCallback,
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
} from '../../../shared/types/connection';