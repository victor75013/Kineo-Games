/**
 * Config Layer - Configuration Centralisée BLE
 */

export {
  IMU_SERVICE_UUID,
  IMU_CHARACTERISTIC_UUIDS,
  OPTIONAL_STANDARD_SERVICES,
  IMU_NAME_HINTS,
  IMU_MANUFACTURER_PREFIXES,
  DEFAULT_SCAN_CONFIG,
  DEFAULT_CONNECTION_CONFIG,
  DEFAULT_IMU_FILTER_CONFIG,
  DEFAULT_RECONNECTION_POLICY,
  BLE_TIMEOUTS,
  PHYSICAL_LIMITS,
  BLE_FEATURE_FLAGS
} from './ble-constants';

export {
  ScanStrategy,
  LEScanStrategy,
  ChooserScanStrategy,
  HybridScanStrategy,
  SCAN_STRATEGIES,
  getBestScanStrategy,
  executeScan
} from './scan-config';

export type { ScanStrategyResult } from './scan-config';

export {
  ReconnectionManager,
  createReconnectionManager,
  AGGRESSIVE_RECONNECTION_POLICY,
  CONSERVATIVE_RECONNECTION_POLICY,
  BACKGROUND_RECONNECTION_POLICY
} from './reconnection-config';

export type {
  ReconnectionManagerOptions,
  ReconnectionState,
  HealthCheckConfig
} from './reconnection-config';

// Types réexportés
export type {
  ScanConfig,
  ConnectionConfig,
  ReconnectionPolicy,
  ConnectionHealth,
  HealthCheckConfig as HealthCheckConfigType
} from '../../../shared/types/connection';