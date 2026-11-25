/**
 * API Publique BLE - Point d'entrée unifié
 */

// Transport types
export type {
  BLETransport,
  TransportScanOptions,
  TransportScanResult,
  TransportRequestDeviceFilters,
  TransportDevice,
  TransportGATTConnection,
  NotificationSubscription,
  TransportError,
  TransportType,
  TransportFactoryOptions
} from './transports/index';

// Transport values
export {
  createBLETransport,
  getCurrentTransport,
  resetTransports,
  getWebBluetoothTransport,
  getMockBLETransport,
  WebBluetoothTransport,
  MockBLETransport
} from './transports/index';

// Transport internals (pour usage avancé)
export {
  toTransportDevice,
  toBLEAdvertisement,
  withTransportTimeout,
  mapTransportError
} from './ble-transport';

export type { BLETransport as IBleTransport } from './ble-transport';