/**
 * UI Layer - Composants React pour BLE
 */

export { BLEStatusIndicator } from './components/ble-status-indicator.tsx';
export { DevicePicker } from './components/device-picker.tsx';
export { ConnectionProgress } from './components/connection-progress.tsx';
export { IMUDebugPanel } from './components/imu-debug-panel.tsx';

// Types pour les props
export type {
  BLEStatusIndicatorProps,
  DevicePickerProps,
  ConnectionProgressProps,
  IMUDebugPanelProps
} from './components/ble-status-indicator.tsx';