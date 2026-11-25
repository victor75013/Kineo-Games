/**
 * Types Connexion - Machine à états, événements, gestion cycle de vie
 */

import type { BLEDevice, BLEError, ConnectionState, ConnectionEvent, ConnectionInfo, DisconnectReason, ProgressUpdate, RawBLEMeasurement, ScanConfig, ConnectionConfig, ScanMethod, GATTService, UUID, ErrorCode } from './ble.js';
import type { FilteredIMUData, IMUFilterConfig } from './imu.js';

// Re-export commonly used types from ble.ts
export type { ScanConfig, ConnectionConfig, ReconnectionPolicy, ConnectionHealth, HealthCheckConfig, BLEError, GATTService, UUID, ErrorCode, ScanMethod, BLEDevice, ConnectionState, ConnectionEvent, ConnectionInfo, DisconnectReason, ProgressUpdate, RawBLEMeasurement } from './ble.js';
export type { FilteredIMUData, IMUFilterConfig } from './imu.js';

// Web Bluetooth API types (global from lib.dom.d.ts) - use interface declaration merging
interface BluetoothDevice extends EventTarget {
  readonly id: string;
  readonly name: string | null;
  readonly gatt: BluetoothRemoteGATTServer | null;
  readonly uuids: string[];
  watchAdvertisements(options?: { acceptAllAdvertisements?: boolean }): Promise<void>;
}

interface BluetoothRemoteGATTServer extends EventTarget {
  readonly connected: boolean;
  readonly device: BluetoothDevice;
  getPrimaryService(service: string | number): Promise<BluetoothRemoteGATTService>;
  getPrimaryServices(service?: string | number): Promise<BluetoothRemoteGATTService[]>;
}

interface BluetoothRemoteGATTService {
  readonly uuid: string;
  readonly isPrimary: boolean;
  readonly device: BluetoothDevice;
  getCharacteristic(characteristic: string | number): Promise<BluetoothRemoteGATTCharacteristic>;
  getCharacteristics(characteristic?: string | number): Promise<BluetoothRemoteGATTCharacteristic[]>;
}

interface BluetoothRemoteGATTCharacteristic extends EventTarget {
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

interface BluetoothCharacteristicProperties {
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

// ============================================================================
// Contexte Partagé (données mutables pendant cycle de vie)
// ============================================================================

/** Contexte mutable partagé entre états de la FSM */
export interface ConnectionContext {
  // Device & Connexion
  device: BLEDevice | null;
  server: BluetoothRemoteGATTServer | null;
  mtu: number;

  // Services & Caractéristiques
  targetService: BluetoothRemoteGATTService | null;
  services: Map<UUID, GATTService>;
  characteristics: Map<UUID, BluetoothRemoteGATTCharacteristic>;
  characteristicDescriptors: Map<UUID, CharacteristicDescriptor>;

  // Callbacks actifs
  onProgress: ProgressCallback | null;
  onData: RawDataCallback | null;
  onDisconnected: (() => void) | null;

  // Nettoyage
  notificationCleanups: Array<() => Promise<void> | void>;
  abortController: AbortController | null;

  // Reconnexion
  reconnectionAttempt: number;
  lastKnownConfig: ConnectionConfig | null;

  // Timing
  connectedAt: number | null;
  lastActivityAt: number;
}

/** Descripteur caractéristique enrichi */
export interface CharacteristicDescriptor {
  uuid: string;
  read: boolean;
  notify: boolean;
  indicate: boolean;
  write: boolean;
  value?: DataView;
}

/** Callback progression */
export type ProgressCallback = (update: ProgressUpdate) => void;

/** Callback données brutes */
export type RawDataCallback = (measurement: RawBLEMeasurement) => void;

// ============================================================================
// Machine à États - Définition Formelle
// ============================================================================

/** Transition d'état */
export interface StateTransition<S extends ConnectionState = ConnectionState> {
  readonly from: S | readonly S[];
  readonly to: S;
  readonly event: ConnectionEvent['type'];
  readonly guard?: (context: ConnectionContext, event: ConnectionEvent) => boolean;
  readonly action?: (context: ConnectionContext, event: ConnectionEvent) => Promise<void> | void;
}

/** Configuration complète de la FSM */
export interface FSMConfig {
  readonly initialState: ConnectionState;
  readonly states: readonly ConnectionState[];
  readonly transitions: readonly StateTransition[];
  readonly onStateChange?: (from: ConnectionState, to: ConnectionState, context: ConnectionContext) => void;
  readonly onError?: (error: BLEError, context: ConnectionContext) => void;
}

/** Résultat d'une transition */
export interface TransitionResult {
  readonly success: boolean;
  readonly newState: ConnectionState;
  readonly error?: BLEError;
}

// ============================================================================
// Gestionnaire de Connexion (API publique)
// ============================================================================

/** Options de connexion */
export interface ConnectOptions {
  readonly scanConfig?: Partial<ScanConfig>;
  readonly connectionConfig?: Partial<ConnectionConfig>;
  readonly onProgress?: ProgressCallback;
  readonly onData?: RawDataCallback;
  readonly onDisconnected?: () => void;
}

/** Résultat de connexion */
export interface ConnectResult {
  readonly success: boolean;
  readonly connectionInfo?: ConnectionInfo;
  readonly error?: BLEError;
}

/** Interface publique du gestionnaire de connexion */
export interface IConnectionManager {
  readonly state: ConnectionState;
  readonly context: Readonly<ConnectionContext>;
  readonly isSupported: boolean;

  // Cycle de vie
  connect(options?: ConnectOptions): Promise<ConnectResult>;
  disconnect(): Promise<void>;
  reset(): void;

  // Événements
  onStateChange(listener: (state: ConnectionState, context: ConnectionContext) => void): () => void;
  onProgress(listener: ProgressCallback): () => void;
  onData(listener: RawDataCallback): () => void;
  onError(listener: (error: BLEError) => void): () => void;

  // Utilitaires
  getConnectionInfo(): ConnectionInfo | null;
  forceReconnect(): Promise<ConnectResult>;
}

// ============================================================================
// Reconnexion
// ============================================================================

/** Politique de reconnexion */
export interface ReconnectionPolicy {
  readonly enabled: boolean;
  readonly maxAttempts: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly backoffMultiplier: number;
  readonly jitterFactor: number; // 0-1
  readonly recoverableCodes: readonly ErrorCode[];
  readonly shouldReconnect: (error: BLEError, attempt: number, context: ConnectionContext) => boolean;
}

/** État reconnexion */
export interface ReconnectionState {
  readonly isReconnecting: boolean;
  readonly attempt: number;
  readonly maxAttempts: number;
  readonly nextAttemptAt: number | null;
  readonly lastError: BLEError | null;
}

/** Gestionnaire reconnexion */
export interface IReconnectionManager {
  readonly state: ReconnectionState;
  readonly policy: ReconnectionPolicy;

  executeWithReconnection<T>(
    operation: (context: ConnectionContext) => Promise<T>,
    context: ConnectionContext
  ): Promise<T>;

  cancel(): void;
  reset(): void;
}

// ============================================================================
// Health Check & Monitoring
// ============================================================================

/** Métriques de santé connexion */
export interface ConnectionHealth {
  readonly isHealthy: boolean;
  readonly rssi: number | null;
  readonly mtu: number;
  readonly notificationsActive: number;
  readonly lastDataAt: number | null;
  readonly latencyMs: number | null;
  readonly errorRate: number; // erreurs/minute
}

/** Configuration health check */
export interface HealthCheckConfig {
  readonly enabled: boolean;
  readonly intervalMs: number;
  readonly rssiThreshold: number; // dBm, en-dessous = warning
  readonly latencyThresholdMs: number;
  readonly maxErrorRatePerMinute: number;
  readonly onDegraded: (health: ConnectionHealth) => void;
  readonly onCritical: (health: ConnectionHealth) => void;
}

// ============================================================================
// Device Selector (Logique sélection device)
// ============================================================================

/** Critères de scoring device */
export interface DeviceScoringCriteria {
  readonly nameMatchWeight: number;
  readonly rssiWeight: number;
  readonly serviceMatchWeight: number;
  readonly manufacturerDataWeight: number;
}

/** Device avec score calculé */
export interface ScoredDevice extends BLEDevice {
  readonly score: number;
  readonly matchedCriteria: {
    readonly nameMatch: boolean;
    readonly rssiQuality: 'excellent' | 'good' | 'fair' | 'poor';
    readonly serviceMatch: boolean;
    readonly hasManufacturerData: boolean;
  };
}

/** Sélecteur de device */
export interface IDeviceSelector {
  selectBest(devices: readonly BLEDevice[], criteria?: Partial<DeviceScoringCriteria>): ScoredDevice | null;
  filterCandidates(devices: readonly BLEDevice[], hints: readonly string[]): readonly BLEDevice[];
  sortByScore(devices: readonly ScoredDevice[]): readonly ScoredDevice[];
}

// ============================================================================
// GATT Manager
// ============================================================================

/** Résultat découverte services */
export interface ServiceDiscoveryResult {
  readonly targetService: BluetoothRemoteGATTService | null;
  readonly allServices: readonly BluetoothRemoteGATTService[];
  readonly fallbackUsed: boolean;
}

/** Résultat configuration caractéristiques */
export interface CharacteristicConfigResult {
  readonly configured: readonly CharacteristicDescriptor[];
  readonly failed: readonly { uuid: string; error: BLEError }[];
  readonly notificationsStarted: number;
  readonly initialValuesRead: number;
}

/** Gestionnaire GATT */
export interface IGATTManager {
  discoverServices(server: BluetoothRemoteGATTServer, targetUUID: string): Promise<ServiceDiscoveryResult>;
  configureCharacteristics(
    service: BluetoothRemoteGATTService,
    options: { enableNotifications: boolean; readInitial: boolean }
  ): Promise<CharacteristicConfigResult>;
  startNotifications(characteristic: BluetoothRemoteGATTCharacteristic): Promise<void>;
  stopNotifications(characteristic: BluetoothRemoteGATTCharacteristic): Promise<void>;
  readValue(characteristic: BluetoothRemoteGATTCharacteristic): Promise<DataView>;
}