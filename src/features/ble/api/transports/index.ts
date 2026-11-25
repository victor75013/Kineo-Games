/**
 * Transport Registry & Factory
 * Point d'entrée unique pour obtenir l'adapter de transport
 */

import type { BLETransport } from '../ble-transport';
import {
  WebBluetoothTransport,
  getWebBluetoothTransport,
  createWebBluetoothTransport
} from './web-bluetooth';
import {
  MockBLETransport,
  getMockBLETransport,
  createMockBLETransport
} from './mock';
// Re-export all transport types
export type {
  BLETransport,
  TransportScanOptions,
  TransportScanResult,
  TransportRequestDeviceFilters,
  TransportDevice,
  TransportGATTConnection,
  NotificationSubscription,
  TransportError
} from '../ble-transport';
import { BLE_FEATURE_FLAGS } from '../../config/ble-constants';

// ============================================================================
// Registry
// ============================================================================

type TransportType = 'web-bluetooth' | 'mock' | 'auto';

const transports = new Map<TransportType, BLETransport>();

function registerTransport(type: TransportType, transport: BLETransport): void {
  transports.set(type, transport);
}

function getTransport(type: TransportType): BLETransport | undefined {
  return transports.get(type);
}

// Enregistrer les transports natifs
registerTransport('web-bluetooth', getWebBluetoothTransport());
registerTransport('mock', getMockBLETransport());

// ============================================================================
// Factory
// ============================================================================

/** Options de création transport */
export interface TransportFactoryOptions {
  /** Type forcé ('auto' = détecte selon environnement) */
  type?: TransportType;
  /** Force mock même si WebBluetooth dispo */
  forceMock?: boolean;
  /** Configuration mock */
  mockConfig?: {
    seedDevices?: boolean;
    customDevices?: Array<{ id: string; name: string; rssi?: number }>;
  };
}

/**
 * Crée ou récupère le transport approprié
 * @param options Options de sélection
 * @returns Instance de transport prête à l'emploi
 */
export function createBLETransport(options: TransportFactoryOptions = {}): BLETransport {
  const { type = 'auto', forceMock = false, mockConfig } = options;

  // Mode auto: détecter support
  if (type === 'auto') {
    if (forceMock || BLE_FEATURE_FLAGS.useMockTransport) {
      return getOrCreateMockTransport(mockConfig);
    }

    const webTransport = getWebBluetoothTransport();
    if (webTransport.isSupported) {
      return webTransport;
    }

    // Fallback mock si WebBluetooth non supporté
    console.warn('[BLE] WebBluetooth not supported, falling back to mock transport');
    return getOrCreateMockTransport(mockConfig);
  }

  // Type explicite
  switch (type) {
    case 'web-bluetooth': {
      const transport = getWebBluetoothTransport();
      if (!transport.isSupported) {
        throw new Error('WebBluetooth transport requested but not supported in this environment');
      }
      return transport;
    }
    case 'mock':
      return getOrCreateMockTransport(mockConfig);
    default:
      throw new Error(`Unknown transport type: ${type}`);
  }
}

function getOrCreateMockTransport(config?: TransportFactoryOptions['mockConfig']): MockBLETransport {
  const transport = getMockBLETransport();

  if (config?.customDevices) {
    transport.clearDevices();
    for (const device of config.customDevices) {
      transport.addDevice({
        id: device.id,
        name: device.name,
        rssi: device.rssi ?? -50
      });
    }
  } else if (config?.seedDevices !== false) {
    // Devices par défaut déjà seedés au constructeur
  }

  return transport;
}

/**
 * Récupère le transport actuel (singleton)
 * Utile pour accès global dans l'app
 */
export function getCurrentTransport(): BLETransport | null {
  // Priorité: mock si flag, sinon web-bluetooth
  if (BLE_FEATURE_FLAGS.useMockTransport) {
    return getMockBLETransport();
  }
  const web = getWebBluetoothTransport();
  if (web.isSupported) return web;
  return getMockBLETransport();
}

/** Reset tous les transports (pour tests) */
export function resetTransports(): void {
  getWebBluetoothTransport().destroy();
  getMockBLETransport().reset();
  transports.clear();
  registerTransport('web-bluetooth', createWebBluetoothTransport());
  registerTransport('mock', createMockBLETransport());
}

// ============================================================================
// Exports
// ============================================================================

export {
  WebBluetoothTransport,
  getWebBluetoothTransport,
  createWebBluetoothTransport
} from './web-bluetooth';

export {
  MockBLETransport,
  getMockBLETransport,
  createMockBLETransport
} from './mock';

export {
  toTransportDevice,
  toBLEAdvertisement,
  withTransportTimeout,
  mapTransportError
} from '../ble-transport';

export type { TransportType };