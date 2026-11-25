/**
 * Interface Transport BLE - Abstraction pour multiples implémentations
 * Permet: WebBluetooth natif, Mock pour tests, WebSocket bridge, etc.
 */

import type {
  BLEDevice,
  BLEAdvertisement,
  RequestDeviceFilters,
  LEScanOptions,
  UUID,
  UUID16,
  CharacteristicDescriptor,
  GATTService,
  GATTConnection,
  ProgressUpdate,
  RawBLEMeasurement,
  ErrorCode,
  BluetoothDevice,
  BluetoothRemoteGATTServer,
  BluetoothRemoteGATTService,
  BluetoothRemoteGATTCharacteristic,
  BluetoothAdvertisingEvent
} from '../../../shared/types/ble';
import { BLEError, mapDOMError, isBLEError } from '../../../shared/errors/ble-errors';

// ============================================================================
// Types Transport
// ============================================================================

/** Options de scan pour le transport */
export interface TransportScanOptions extends LEScanOptions {
  /** Filtres pour requestDevice si fallback */
  requestDeviceFilters?: RequestDeviceFilters;
  /** Callback progression */
  onProgress?: (update: ProgressUpdate) => void;
}

/** Résultat de scan */
export interface TransportScanResult {
  readonly method: 'le-scan' | 'chooser' | 'hybrid';
  readonly devices: readonly BLEDevice[];
  readonly advertisements?: readonly BLEAdvertisement[];
  readonly durationMs?: number;
}

/** Filtres requestDevice */
export interface TransportRequestDeviceFilters extends RequestDeviceFilters {}

/** Device sélectionné */
export interface TransportDevice extends BLEDevice {
  readonly gatt?: BluetoothRemoteGATTServer;
}

/** Connexion GATT abstraite */
export interface TransportGATTConnection {
  readonly device: TransportDevice;
  readonly server: BluetoothRemoteGATTServer;
  readonly mtu: number;
  readonly services: ReadonlyMap<UUID, GATTService>;

  // Opérations
  getPrimaryService(uuid: UUID): Promise<BluetoothRemoteGATTService>;
  getPrimaryServices(): Promise<BluetoothRemoteGATTService[]>;

  // Événements
  onDisconnected(handler: (reason: string) => void): () => void;
}

/** Abonnement aux notifications */
export interface NotificationSubscription {
  readonly characteristic: BluetoothRemoteGATTCharacteristic;
  readonly unsubscribe: () => Promise<void>;
}

/** Interface principale du transport */
export interface BLETransport {
  /** Support navigateur */
  readonly isSupported: boolean;
  readonly name: string;

  // Scan & Découverte
  scan(options?: TransportScanOptions): Promise<TransportScanResult>;
  requestDevice(filters: TransportRequestDeviceFilters): Promise<TransportDevice>;
  stopScan(): void;

  // Connexion GATT
  connect(device: TransportDevice): Promise<TransportGATTConnection>;
  disconnect(device: TransportDevice): Promise<void>;

  // Caractéristiques
  startNotifications(
    characteristic: BluetoothRemoteGATTCharacteristic,
    onData: (data: DataView) => void
  ): Promise<NotificationSubscription>;
  stopNotifications(characteristic: BluetoothRemoteGATTCharacteristic): Promise<void>;
  readValue(characteristic: BluetoothRemoteGATTCharacteristic): Promise<DataView>;
  writeValue(characteristic: BluetoothRemoteGATTCharacteristic, value: BufferSource): Promise<void>;

  // Événements globaux
  onAdvertisement(handler: (adv: BLEAdvertisement) => void): () => void;
  onAvailabilityChange(handler: (available: boolean) => void): () => void;
}

// ============================================================================
// Erreurs Transport
// ============================================================================

export class TransportError extends BLEError {
  constructor(
    code: ErrorCode,
    message: string,
    options: { recoverable?: boolean; cause?: Error; context?: Record<string, unknown> } = {}
  ) {
    super(code, message, {
      recoverable: options.recoverable ?? true,
      userMessage: (options.context?.[`userMessage`] as string) ?? 'Erreur de communication Bluetooth',
      cause: options.cause,
      context: options.context
    });
  }
}

// ============================================================================

// ============================================================================
// Helpers Communs
// ============================================================================

/** Convertit device WebBluetooth vers TransportDevice */
export function toTransportDevice(device: BluetoothDevice): TransportDevice {
  return {
    id: device.id,
    name: device.name,
    uuids: Array.from(device.uuids ?? []).map(u => u.toLowerCase()) as UUID[],
    rssi: null,
    gatt: device.gatt ?? undefined
  };
}

/** Convertit advertisement event vers BLEAdvertisement */
export function toBLEAdvertisement(event: BluetoothAdvertisingEvent): BLEAdvertisement {
  const device = toTransportDevice(event.device);
  // Convert serviceData string keys to UUID
  const serviceData = event.serviceData
    ? new Map(Array.from(event.serviceData.entries()).map(([k, v]) => [k as UUID, v]))
    : undefined;
  return {
    device,
    rssi: event.rssi ?? -999,
    txPower: event.txPower ?? undefined,
    uuids: device.uuids,
    manufacturerData: event.manufacturerData ? new Map(event.manufacturerData) : undefined,
    serviceData,
    timestamp: Date.now()
  };
}

/** Wrappe une promesse avec timeout */
export function withTransportTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  operation: string
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => {
        const error = new TransportError(
          'CONNECTION_TIMEOUT',
          `${operation} timeout after ${timeoutMs}ms`,
          { recoverable: true, context: { operation, timeoutMs } }
        );
        reject(error);
      }, timeoutMs)
    )
  ]);
}

/** Mappe erreur DOM vers TransportError */
export function mapTransportError(error: unknown, context?: Record<string, unknown>): TransportError {
  if (isBLEError(error)) return error as TransportError;
  if (error instanceof DOMException) {
    return mapDOMError(error, context) as TransportError;
  }
  return new TransportError(
    'INTERNAL_ERROR',
    error instanceof Error ? error.message : String(error),
    { cause: error instanceof Error ? error : undefined, context }
  );
}