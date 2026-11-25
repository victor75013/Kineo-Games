/**
 * Types BLE Core - Définitions fondamentales pour l'architecture BLE
 * Partagés entre toutes les couches (transport, model, UI)
 */

// ============================================================================
// Identifiants & UUID
// ============================================================================

/** UUID normalisé (format canonique 128-bit avec tirets) */
export type UUID = string & { readonly __brand: unique symbol };

/** UUID 16-bit (Bluetooth SIG assigned numbers) */
export type UUID16 = number & { readonly __brand: unique symbol };

/** Crée un UUID 128-bit valide depuis string */
export function createUUID(uuid: string): UUID {
  const normalized = uuid.toLowerCase().trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(normalized)) {
    throw new Error(`Invalid UUID format: ${uuid}`);
  }
  return normalized as UUID;
}

/** Crée un UUID 16-bit */
export function createUUID16(value: number): UUID16 {
  if (value < 0 || value > 0xffff || !Number.isInteger(value)) {
    throw new Error(`Invalid UUID16: ${value}`);
  }
  return value as UUID16;
}

/** Convertit UUID16 vers UUID 128-bit (Bluetooth Base UUID) */
export function uuid16ToUUID(uuid16: UUID16): UUID {
  return `0000${uuid16.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb` as UUID;
}

/** Vérifie si un UUID correspond à un UUID16 connu */
export function uuidMatches16(uuid: UUID, uuid16: UUID16): boolean {
  return uuid.startsWith(`0000${uuid16.toString(16).padStart(4, '0')}-`);
}

// ============================================================================
// Device & Advertisement
// ============================================================================

/** Informations minimales d'un device BLE découvert */
export interface BLEDevice {
  readonly id: string;
  readonly name: string | null;
  readonly uuids: readonly UUID[];
  readonly rssi: number | null;
  readonly manufacturerData?: Map<number, DataView>;
  readonly serviceData?: Map<UUID, DataView>;
}

/** Données d'advertisement reçues lors du scan */
export interface BLEAdvertisement {
  readonly device: BLEDevice;
  readonly rssi: number;
  readonly txPower?: number;
  readonly timestamp: number;
  readonly uuids: readonly UUID[];
  readonly manufacturerData?: Map<number, DataView>;
  readonly serviceData?: Map<UUID, DataView>;
}

/** Filtres pour requestDevice() */
export interface RequestDeviceFilters {
  readonly filters?: readonly BluetoothRequestDeviceFilter[];
  readonly optionalServices?: readonly (UUID | UUID16)[];
  readonly acceptAllDevices?: boolean;
}

/** Options de scan LE */
export interface LEScanOptions {
  readonly acceptAllAdvertisements?: boolean;
  readonly keepRepeatedDevices?: boolean;
  readonly filters?: readonly BluetoothLEScanFilter[];
}

// ============================================================================
// GATT Types
// ============================================================================

/** Propriétés d'une caractéristique GATT */
export interface CharacteristicProperties {
  readonly broadcast: boolean;
  readonly read: boolean;
  readonly writeWithoutResponse: boolean;
  readonly write: boolean;
  readonly notify: boolean;
  readonly indicate: boolean;
  readonly authenticatedSignedWrites: boolean;
  readonly reliableWrite: boolean;
  readonly writableAuxiliaries: boolean;
}

/** Descripteur de caractéristique simplifié */
export interface CharacteristicDescriptor {
  readonly uuid: UUID;
  readonly properties: CharacteristicProperties;
  readonly value?: DataView;
  // Convenience properties (mirror from CharacteristicProperties)
  readonly broadcast?: boolean;
  readonly read?: boolean;
  readonly writeWithoutResponse?: boolean;
  readonly write?: boolean;
  readonly notify?: boolean;
  readonly indicate?: boolean;
  readonly authenticatedSignedWrites?: boolean;
  readonly reliableWrite?: boolean;
  readonly writableAuxiliaries?: boolean;
}

/** Service GATT découvert */
export interface GATTService {
  readonly uuid: UUID;
  readonly isPrimary: boolean;
  readonly characteristics: ReadonlyMap<UUID, CharacteristicDescriptor>;
  readonly includedServices: readonly UUID[];
}

/** Connexion GATT active */
export interface GATTConnection {
  readonly device: BLEDevice;
  readonly server: BluetoothRemoteGATTServer;
  readonly mtu: number;
  readonly services: ReadonlyMap<UUID, GATTService>;
}

// ============================================================================
// Configuration Scan & Connexion
// ============================================================================

/** Configuration de scan */
export interface ScanConfig {
  /** Durée max du scan LE en ms */
  readonly durationMs: number;
  /** Intervalle de tick de progression en ms */
  readonly tickMs: number;
  /** Activer LE Scan (navigator.bluetooth.requestLEScan) */
  readonly useLEScan: boolean;
  /** Fallback vers chooser système si LE Scan échoue */
  readonly fallbackToChooser: boolean;
  /** Hints de nom pour détection IMU */
  readonly nameHints: readonly string[];
  /** Services optionnels à demander */
  readonly optionalServices: readonly (UUID | UUID16)[];
  /** Filtres BluetoothRequestDeviceFilter prédéfinis */
  readonly predefinedFilters?: readonly BluetoothRequestDeviceFilter[];
}

/** Configuration connexion GATT */
export interface ConnectionConfig {
  /** Timeout connexion GATT en ms */
  readonly timeoutMs: number;
  /** MTU négociée souhaitée */
  readonly mtu: number;
  /** UUID du service IMU cible */
  readonly targetServiceUUID: UUID;
  /** Activer notifications par défaut */
  readonly enableNotificationsByDefault: boolean;
  /** Lire valeur initiale des caractéristiques lisibles */
  readonly readInitialValues: boolean;
}

// ============================================================================
// État Connexion (pour State Machine)
// ============================================================================

/** États possibles de la connexion BLE */
export type ConnectionState =
  | 'idle'
  | 'scanning'
  | 'selecting'
  | 'connecting'
  | 'discovering'
  | 'configuring'
  | 'connected'
  | 'disconnecting'
  | 'reconnecting'
  | 'error';

/** Événements de la machine à états */
export type ConnectionEvent =
  | { readonly type: 'START_SCAN'; readonly config?: Partial<ScanConfig> }
  | { readonly type: 'SCAN_COMPLETE'; readonly devices: readonly BLEDevice[]; readonly method: ScanMethod }
  | { readonly type: 'DEVICE_SELECTED'; readonly device: BLEDevice }
  | { readonly type: 'GATT_CONNECTING' }
  | { readonly type: 'GATT_CONNECTED'; readonly server: BluetoothRemoteGATTServer; readonly mtu: number }
  | { readonly type: 'SERVICES_DISCOVERED'; readonly services: readonly GATTService[] }
  | { readonly type: 'CHARACTERISTICS_READY'; readonly characteristics: readonly CharacteristicDescriptor[] }
  | { readonly type: 'CONNECTED'; readonly connectionInfo: ConnectionInfo }
  | { readonly type: 'DISCONNECTED'; readonly reason: DisconnectReason; readonly wasClean: boolean }
  | { readonly type: 'ERROR'; readonly error: BLEError }
  | { readonly type: 'RETRY' }
  | { readonly type: 'CANCEL' }
  | { readonly type: 'RESET' };

/** Méthode de scan utilisée */
export type ScanMethod = 'le-scan' | 'chooser-only' | 'hybrid';

/** Raison de déconnexion */
export type DisconnectReason =
  | 'user_requested'
  | 'device_out_of_range'
  | 'connection_timeout'
  | 'gatt_error'
  | 'pairing_failed'
  | 'unsupported_feature'
  | 'unknown';

/** Informations de connexion établie */
export interface ConnectionInfo {
  readonly device: BLEDevice;
  readonly scanMethod: ScanMethod;
  readonly candidatesCount: number;
  readonly servicesCount: number;
  readonly targetServiceUUID: UUID;
  readonly characteristics: readonly CharacteristicDescriptor[];
  readonly mtu: number;
  readonly connectedAt: number;
}

// ============================================================================
// Progression & Callbacks
// ============================================================================

/** Mise à jour de progression (pour UI) */
export interface ProgressUpdate {
  readonly progress: number; // 0-100
  readonly message: string;
  readonly log?: boolean;
  readonly stage?: ConnectionState;
  readonly metadata?: Record<string, unknown>;
}

/** Callback de progression */
export type ProgressCallback = (update: ProgressUpdate) => void;

/** Callback données IMU brutes */
export type RawDataCallback = (measurement: RawBLEMeasurement) => void;

/** Mesure BLE brute reçue */
export interface RawBLEMeasurement {
  readonly uuid: UUID;
  readonly type: 'notification' | 'indication' | 'read';
  readonly bytes: readonly number[];
  readonly hex: string;
  readonly timestamp: number;
}

// ============================================================================
// Gestion Erreurs (Types de base, implémentation dans shared/errors/)
// ============================================================================

/** Code d'erreur standardisé */
export type ErrorCode =
  | 'UNSUPPORTED_BROWSER'
  | 'PERMISSION_DENIED'
  | 'DEVICE_NOT_FOUND'
  | 'SCAN_FAILED'
  | 'SCAN_TIMEOUT'
  | 'CONNECTION_FAILED'
  | 'CONNECTION_TIMEOUT'
  | 'GATT_DISCONNECTED'
  | 'SERVICE_DISCOVERY_FAILED'
  | 'CHARACTERISTIC_CONFIG_FAILED'
  | 'NOTIFICATION_START_FAILED'
  | 'READ_VALUE_FAILED'
  | 'INVALID_DATA_FORMAT'
  | 'RECONNECTION_EXHAUSTED'
  | 'INTERNAL_ERROR';

/** Erreur BLE typée (interface, implémentation dans errors/) */
export interface BLEError extends Error {
  readonly code: ErrorCode;
  readonly recoverable: boolean;
  readonly userMessage: string;
  readonly timestamp: Date;
  readonly context: Readonly<Record<string, unknown>>;
  readonly cause?: Error;
}

// ============================================================================
// Web Bluetooth API Type Declarations (for TypeScript compilation)
// These mirror the Web Bluetooth API (navigator.bluetooth, etc.)
// ============================================================================

export interface BluetoothRequestDeviceFilter {
  services?: (string | number)[];
  name?: string;
  namePrefix?: string;
  manufacturerId?: number;
}

export interface BluetoothLEScanFilter {
  services?: (string | number)[];
  name?: string;
  namePrefix?: string;
  manufacturerId?: number;
  manufacturerDataPrefix?: BufferSource;
}

export interface BluetoothLEScanOptions {
  acceptAllAdvertisements?: boolean;
  keepRepeatedDevices?: boolean;
  filters?: readonly BluetoothLEScanFilter[];
}

export interface BluetoothLEScan {
  readonly active: boolean;
  stop(): void;
  [Symbol.asyncIterator](): AsyncIterator<BluetoothAdvertisingEvent>;
}

export interface BluetoothAdvertisingEvent extends Event {
  readonly device: BluetoothDevice;
  readonly rssi: number | null;
  readonly txPower: number | null;
  readonly uuids: readonly string[];
  readonly manufacturerData: Map<number, DataView> | null;
  readonly serviceData: Map<string, DataView> | null;
}

export interface BluetoothDevice extends EventTarget {
  readonly id: string;
  readonly name: string | null;
  readonly gatt: BluetoothRemoteGATTServer | null;
  readonly uuids: readonly string[];
  watchAdvertisements(options?: { acceptAllAdvertisements?: boolean }): Promise<void>;
}

export interface BluetoothRemoteGATTServer extends EventTarget {
  readonly connected: boolean;
  readonly device: BluetoothDevice;
  connect(): Promise<BluetoothRemoteGATTServer>;
  disconnect(): void;
  getPrimaryService(service: string | number): Promise<BluetoothRemoteGATTService>;
  getPrimaryServices(service?: string | number): Promise<BluetoothRemoteGATTService[]>;
}

export interface BluetoothRemoteGATTService {
  readonly uuid: string;
  readonly isPrimary: boolean;
  readonly device: BluetoothDevice;
  getCharacteristic(characteristic: string | number): Promise<BluetoothRemoteGATTCharacteristic>;
  getCharacteristics(characteristic?: string | number): Promise<BluetoothRemoteGATTCharacteristic[]>;
}

export interface BluetoothRemoteGATTCharacteristic extends EventTarget {
  readonly uuid: string;
  readonly service: BluetoothRemoteGATTService;
  readonly properties: BluetoothCharacteristicProperties;
  readonly value: DataView | null;
  readValue(): Promise<DataView>;
  writeValue(value: BufferSource): Promise<void>;
  startNotifications(): Promise<void>;
  stopNotifications(): Promise<void>;
  addEventListener(type: 'characteristicvaluechanged', listener: (this: this, event: Event) => void, options?: boolean | AddEventListenerOptions): void;
  removeEventListener(type: 'characteristicvaluechanged', listener: (this: this, event: Event) => void, options?: boolean | EventListenerOptions): void;
}

export interface BluetoothCharacteristicProperties {
  readonly broadcast: boolean;
  readonly read: boolean;
  readonly writeWithoutResponse: boolean;
  readonly write: boolean;
  readonly notify: boolean;
  readonly indicate: boolean;
  readonly authenticatedSignedWrites: boolean;
  readonly reliableWrite: boolean;
  readonly writableAuxiliaries: boolean;
}

// Navigator extension for Web Bluetooth
declare global {
  interface Navigator {
    readonly bluetooth: {
      requestDevice(options: RequestDeviceFilters): Promise<BluetoothDevice>;
      requestLEScan(options: BluetoothLEScanOptions): Promise<BluetoothLEScan>;
      getAvailability(): Promise<boolean>;
    };
  }
}