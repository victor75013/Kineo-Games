/**
 * Machine à États Connexion BLE - Implémentation Formelle
 * Basée sur la définition dans shared/types/connection.ts
 */

import type {
  ConnectionState,
  ConnectionEvent,
  ConnectionContext,
  StateTransition,
  FSMConfig,
  TransitionResult,
  ConnectionInfo,
  BLEDevice,
  ScanConfig,
  ConnectionConfig,
  ProgressUpdate,
  RawBLEMeasurement,
  ProgressCallback,
  RawDataCallback,
  ErrorCode,
  UUID
} from '../../../shared/types/connection';
import type {
  BluetoothRemoteGATTCharacteristic,
  CharacteristicDescriptor
} from '../../../shared/types/ble';
import { BLEError, GATTConnectionError, GATTDisconnectedError, ServiceDiscoveryError, isBLEError } from '../../../shared/errors/ble-errors';
import { createEventEmitter } from '../../../shared/utils/event-emitter';
import { executeWithRetry, DEFAULT_RETRY_POLICY } from '../../../shared/utils/retry';
import { DEFAULT_SCAN_CONFIG, DEFAULT_CONNECTION_CONFIG, IMU_SERVICE_UUID, BLE_TIMEOUTS, IMU_NAME_HINTS } from '../config/ble-constants';
import { executeScan } from '../config/scan-config';
import { ReconnectionManager, createReconnectionManager } from '../config/reconnection-config';
import { getCurrentTransport } from '../api/transports/index';
import type { BLETransport } from '../api/transports/index';

// ============================================================================
// Configuration FSM
// ============================================================================

const FSM_CONFIG: FSMConfig = {
  initialState: 'idle',
  states: [
    'idle', 'scanning', 'selecting', 'connecting',
    'discovering', 'configuring', 'connected',
    'disconnecting', 'reconnecting', 'error'
  ],
  transitions: [
    // IDLE -> SCANNING
    { from: 'idle', to: 'scanning', event: 'START_SCAN' },

    // SCANNING -> SELECTING / ERROR / IDLE
    { from: 'scanning', to: 'selecting', event: 'SCAN_COMPLETE', guard: (ctx, e) => (e as any).devices.length > 0 },
    { from: 'scanning', to: 'error', event: 'SCAN_COMPLETE', guard: (ctx, e) => (e as any).devices.length === 0 },
    { from: 'scanning', to: 'idle', event: 'CANCEL' },
    { from: 'scanning', to: 'error', event: 'ERROR' },

    // SELECTING -> CONNECTING
    { from: 'selecting', to: 'connecting', event: 'DEVICE_SELECTED' },
    { from: 'selecting', to: 'idle', event: 'CANCEL' },

    // CONNECTING -> DISCOVERING / ERROR / RECONNECTING
    { from: 'connecting', to: 'discovering', event: 'GATT_CONNECTED' },
    { from: 'connecting', to: 'error', event: 'ERROR', guard: (ctx, e) => !(e as any).error?.recoverable },
    { from: 'connecting', to: 'reconnecting', event: 'ERROR', guard: (ctx, e) => (e as any).error?.recoverable },

    // DISCOVERING -> CONFIGURING / ERROR
    { from: 'discovering', to: 'configuring', event: 'SERVICES_DISCOVERED' },
    { from: 'discovering', to: 'error', event: 'ERROR' },

    // CONFIGURING -> CONNECTED / ERROR
    { from: 'configuring', to: 'connected', event: 'CHARACTERISTICS_READY' },
    { from: 'configuring', to: 'error', event: 'ERROR' },

    // CONNECTED -> DISCONNECTING / RECONNECTING / ERROR
    { from: 'connected', to: 'disconnecting', event: 'DISCONNECTED', guard: (ctx, e) => (e as any).wasClean },
    { from: 'connected', to: 'reconnecting', event: 'DISCONNECTED', guard: (ctx, e) => !(e as any).wasClean },
    { from: 'connected', to: 'error', event: 'ERROR' },

    // RECONNECTING -> CONNECTING / ERROR
    { from: 'reconnecting', to: 'connecting', event: 'RETRY' },
    { from: 'reconnecting', to: 'error', event: 'ERROR' },

    // DISCONNECTING -> IDLE
    { from: 'disconnecting', to: 'idle', event: 'DISCONNECTED' },

    // ERROR -> IDLE / RETRY
    { from: 'error', to: 'idle', event: 'RESET' },
    { from: 'error', to: 'scanning', event: 'RETRY' },

    // ANY -> IDLE (CANCEL/RESET global)
    { from: ['scanning', 'selecting', 'connecting', 'discovering', 'configuring', 'reconnecting'], to: 'idle', event: 'CANCEL' },
    { from: ['error'], to: 'idle', event: 'RESET' }
  ]
};

// ============================================================================
// Connection FSM Class
// ============================================================================

export interface ConnectionFSMCallbacks {
  onStateChange?: (from: ConnectionState, to: ConnectionState, context: ConnectionContext) => void;
  onProgress?: (update: ProgressUpdate) => void;
  onData?: (measurement: RawBLEMeasurement) => void;
  onError?: (error: BLEError) => void;
  onConnected?: (info: ConnectionInfo) => void;
  onDisconnected?: (reason: string, wasClean: boolean) => void;
  onReconnecting?: (attempt: number, maxAttempts: number) => void;
  onReconnected?: (info: ConnectionInfo) => void;
}

export class ConnectionFSM {
  private state: ConnectionState = 'idle';
  private context: ConnectionContext;
  private callbacks: ConnectionFSMCallbacks;
  private transport: BLETransport;
  private transportInjected: boolean = false;
  private eventEmitter = createEventEmitter<{
    stateChange: { from: ConnectionState; to: ConnectionState; context: ConnectionContext };
    progress: ProgressUpdate;
    data: RawBLEMeasurement;
    error: BLEError;
    connected: ConnectionInfo;
    disconnected: { reason: string; wasClean: boolean };
    reconnecting: { attempt: number; maxAttempts: number };
    reconnected: ConnectionInfo;
  }>();

  constructor(callbacks: ConnectionFSMCallbacks = {}, transport?: BLETransport) {
    this.callbacks = callbacks;
    this.context = this.createInitialContext();
    // Allow transport injection for testing, fallback to global for backward compatibility
    this.transport = transport ?? undefined as any;
    this.transportInjected = !!transport;

    // Wire callbacks to emitter
    if (callbacks.onProgress) this.onProgress(callbacks.onProgress);
    if (callbacks.onData) this.onData(callbacks.onData);
    if (callbacks.onError) this.onError(callbacks.onError);
    if (callbacks.onStateChange) this.onStateChange(callbacks.onStateChange);
    if (callbacks.onConnected) this.onConnected(callbacks.onConnected);
    if (callbacks.onDisconnected) this.onDisconnected(callbacks.onDisconnected);
    if (callbacks.onReconnecting) this.onReconnecting(callbacks.onReconnecting);
    if (callbacks.onReconnected) this.onReconnected(callbacks.onReconnected);
  }

  /** Injecte le transport (pour tests ou configuration explicite) */
  setTransport(transport: BLETransport): void {
    this.transport = transport;
    this.transportInjected = true;
  }

  /** Récupère le transport actuel (initialise par défaut si nécessaire) */
  private getTransportOrDefault(): BLETransport {
    if (!this.transport) {
      this.transport = getCurrentTransport()!;
    }
    return this.transport;
  }

  private createInitialContext(): ConnectionContext {
    return {
      device: null,
      server: null,
      mtu: 247,
      targetService: null,
      characteristics: new Map(),
      characteristicDescriptors: new Map(),
      onProgress: null,
      onData: null,
      onDisconnected: null,
      notificationCleanups: [],
      abortController: new AbortController(),
      reconnectionAttempt: 0,
      lastKnownConfig: null,
      connectedAt: null,
      lastActivityAt: Date.now()
    };
  }

  // ============================================================================
  // Public API - State Access
  // ============================================================================

  getState(): ConnectionState {
    return this.state;
  }

  getContext(): Readonly<ConnectionContext> {
    return this.context;
  }

  isConnected(): boolean {
    return this.state === 'connected';
  }

  isConnecting(): boolean {
    return ['scanning', 'selecting', 'connecting', 'discovering', 'configuring', 'reconnecting'].includes(this.state);
  }

  isIdle(): boolean {
    return this.state === 'idle';
  }

  hasError(): boolean {
    return this.state === 'error';
  }

  // ============================================================================
  // Event Subscription (Typed)
  // ============================================================================

  onStateChange(listener: (from: ConnectionState, to: ConnectionState, context: ConnectionContext) => void): () => void {
    return this.eventEmitter.on('stateChange', ({ from, to, context }) => listener(from, to, context));
  }

  onProgress(listener: ProgressCallback): () => void {
    return this.eventEmitter.on('progress', listener);
  }

  onData(listener: RawDataCallback): () => void {
    return this.eventEmitter.on('data', listener);
  }

  onError(listener: (error: BLEError) => void): () => void {
    return this.eventEmitter.on('error', listener);
  }

  onConnected(listener: (info: ConnectionInfo) => void): () => void {
    return this.eventEmitter.on('connected', listener);
  }

  onDisconnected(listener: (reason: string, wasClean: boolean) => void): () => void {
    return this.eventEmitter.on('disconnected', listener);
  }

  onReconnecting(listener: (attempt: number, maxAttempts: number) => void): () => void {
    return this.eventEmitter.on('reconnecting', listener);
  }

  onReconnected(listener: (info: ConnectionInfo) => void): () => void {
    return this.eventEmitter.on('reconnected', listener);
  }

  // ============================================================================
  // Core - Dispatch Event
  // ============================================================================

  async dispatch(event: ConnectionEvent): Promise<TransitionResult> {
    const fromState = this.state;
    const transition = this.findTransition(fromState, event.type);

    if (!transition) {
      // Transition non définie - ignorer ou logger
      console.debug(`[FSM] No transition for ${event.type} from ${fromState}`);
      return { success: true, newState: this.state };
    }

    // Vérifier guard
    if (transition.guard && !transition.guard(this.context, event)) {
      console.debug(`[FSM] Guard failed for ${event.type} from ${fromState}`);
      return { success: true, newState: this.state };
    }

    // Exécuter action
    try {
      if (transition.action) {
        await transition.action(this.context, event);
      }
    } catch (error) {
      const bleError = isBLEError(error) ? error : new BLEError('INTERNAL_ERROR', String(error), {
        recoverable: false,
        userMessage: 'Erreur interne',
        cause: error instanceof Error ? error : undefined
      });
      return this.handleError(bleError);
    }

    // Changer état
    const toState = transition.to;
    this.state = toState;

    // Notifier changement
    this.eventEmitter.emit('stateChange', {
      from: fromState,
      to: toState,
      context: this.context
    });
    this.callbacks.onStateChange?.(fromState, toState, this.context);

    console.debug(`[FSM] ${fromState} -> ${toState} (${event.type})`);
    return { success: true, newState: toState };
  }

  private findTransition(from: ConnectionState, eventType: ConnectionEvent['type']): StateTransition | undefined {
    return FSM_CONFIG.transitions.find(t =>
      (Array.isArray(t.from) ? t.from.includes(from) : t.from === from) &&
      t.event === eventType
    );
  }

  // ============================================================================
  // High-Level Operations
  // ============================================================================

  /** Démarre le processus de connexion complet */
  async connect(options: {
    scanConfig?: Partial<ScanConfig>;
    connectionConfig?: Partial<ConnectionConfig>;
    onProgress?: ProgressCallback;
    onData?: RawDataCallback;
  } = {}): Promise<{ success: boolean; info?: ConnectionInfo; error?: BLEError }> {
    if (this.isConnecting() || this.isConnected()) {
      return { success: false, error: new BLEError('INTERNAL_ERROR', 'Already connecting or connected', { recoverable: false }) };
    }

    // Stocker callbacks
    this.context.onProgress = options.onProgress ?? null;
    this.context.onData = options.onData ?? null;
    this.context.lastKnownConfig = { ...DEFAULT_CONNECTION_CONFIG, ...options.connectionConfig };
    this.context.abortController = new AbortController();

    try {
      // 1. Scan
      await this.dispatch({ type: 'START_SCAN', config: { ...DEFAULT_SCAN_CONFIG, ...options.scanConfig } });

      const scanResult = await this.performScan({ ...DEFAULT_SCAN_CONFIG, ...options.scanConfig });
      await this.dispatch({ type: 'SCAN_COMPLETE', devices: scanResult.devices, method: scanResult.method });

      if (scanResult.devices.length === 0) {
        throw new BLEError('DEVICE_NOT_FOUND', 'No devices found', { recoverable: true });
      }

      // 2. Sélection device (auto: meilleur score)
      const selectedDevice = this.selectBestDevice(scanResult.devices);
      await this.dispatch({ type: 'DEVICE_SELECTED', device: selectedDevice });

      // 3. Connexion GATT
      await this.dispatch({ type: 'GATT_CONNECTING' });
      await this.connectGATT(selectedDevice);

      // 4. Découverte services
      await this.dispatch({ type: 'SERVICES_DISCOVERED', services: Array.from(this.context.services.values()) });

      // 5. Configuration caractéristiques
      await this.configureCharacteristics();

      // 6. Connecté !
      const info = this.buildConnectionInfo(selectedDevice, scanResult.method);
      await this.dispatch({ type: 'CONNECTED', connectionInfo: info });

      return { success: true, info };
    } catch (error) {
      const bleError = isBLEError(error) ? error : new BLEError('INTERNAL_ERROR', String(error), {
        recoverable: true,
        userMessage: 'Connexion échouée',
        cause: error instanceof Error ? error : undefined
      });
      await this.handleError(bleError);
      return { success: false, error: bleError };
    }
  }

  /** Déconnecte proprement */
  async disconnect(): Promise<void> {
    if (!this.isConnected() && !this.isConnecting()) return;

    await this.dispatch({ type: 'DISCONNECTED', reason: 'user_requested', wasClean: true });
    await this.cleanup();
    this.context.abortController?.abort();
  }

  /** Force réinitialisation */
  reset(): void {
    this.cleanup();
    this.state = 'idle';
    this.context = this.createInitialContext();
  }

  // ============================================================================
  // Private - Scan
  // ============================================================================

  private async performScan(config: ScanConfig): Promise<{ devices: BLEDevice[]; method: 'le-scan' | 'chooser-only' | 'hybrid' }> {
    const onProgress = (update: { progress: number; message: string }) => {
      this.reportProgress({
        progress: update.progress,
        message: update.message,
        log: false,
        stage: 'scanning'
      });
    };

    const result = await executeScan(config, onProgress);
    return { devices: result.devices, method: result.method };
  }

  private selectBestDevice(devices: BLEDevice[]): BLEDevice {
    // Scoring simple: IMU-like name > RSSI
    return devices.sort((a, b) => {
      const aIsImu = IMU_NAME_HINTS.some(h => a.name?.toLowerCase().includes(h));
      const bIsImu = IMU_NAME_HINTS.some(h => b.name?.toLowerCase().includes(h));
      if (aIsImu !== bIsImu) return bIsImu ? 1 : -1;
      return (b.rssi ?? -999) - (a.rssi ?? -999);
    })[0];
  }

  // ============================================================================
  // Private - GATT Connection
  // ============================================================================

  private async connectGATT(device: BLEDevice): Promise<void> {
    const transport = this.getTransportOrDefault();

    this.reportProgress({ progress: 60, message: 'Connexion GATT...', log: true, stage: 'connecting' });

    const connection = await executeWithRetry(
      () => transport.connect(device),
      {
        policy: {
          ...DEFAULT_RETRY_POLICY,
          maxAttempts: 2,
          isRetryable: (e) => isBLEError(e) && e.recoverable
        },
        abortSignal: this.context.abortController?.signal
      }
    );

    if (!connection.success) {
      throw connection.error ?? new GATTConnectionError('GATT connection failed');
    }

    this.context.server = connection.value!.server;
    this.context.mtu = connection.value!.mtu;

    this.reportProgress({ progress: 75, message: 'Connexion GATT établie', log: true, stage: 'discovering' });
    await this.dispatch({ type: 'GATT_CONNECTED', server: this.context.server, mtu: this.context.mtu });
  }

  // ============================================================================
  // Private - Service Discovery
  // ============================================================================

  private async discoverServices(): Promise<void> {
    const config = this.context.lastKnownConfig!;
    const targetUUID = config.targetServiceUUID;

    this.reportProgress({ progress: 80, message: 'Découverte services...', log: true, stage: 'discovering' });

    try {
      // Essayer service cible d'abord
      this.context.targetService = await this.context.server!.getPrimaryService(targetUUID);
    } catch {
      // Fallback: découvrir tous et trouver un compatible
      this.reportProgress({ progress: 82, message: 'Service cible absent, scan complet...', log: true });

      const services = await this.context.server!.getPrimaryServices();
      for (const service of services) {
        const chars = await service.getCharacteristics();
        const hasDataChar = chars.some(c => c.properties.notify || c.properties.indicate || c.properties.read);
        if (hasDataChar) {
          this.context.targetService = service;
          break;
        }
      }

      if (!this.context.targetService) {
        throw new ServiceDiscoveryError('No compatible service found');
      }
    }

    // Stocker services
    this.context.services = new Map();
    this.context.services.set(this.context.targetService.uuid, {
      uuid: this.context.targetService.uuid,
      isPrimary: this.context.targetService.isPrimary,
      characteristics: new Map(),
      includedServices: []
    });

    this.reportProgress({ progress: 85, message: `Service trouvé: ${this.context.targetService.uuid}`, log: true });
  }

  // ============================================================================
  // Private - Characteristic Configuration
  // ============================================================================

  private async configureCharacteristics(): Promise<void> {
    const config = this.context.lastKnownConfig!;
    const service = this.context.targetService!;

    this.reportProgress({ progress: 88, message: 'Configuration caractéristiques...', log: true, stage: 'configuring' });

    const characteristics = await service.getCharacteristics();
    const discovered: CharacteristicDescriptor[] = [];

    for (const char of characteristics) {
      const descriptor: CharacteristicDescriptor = {
        uuid: char.uuid,
        read: char.properties.read,
        notify: char.properties.notify,
        indicate: char.properties.indicate,
        write: char.properties.write
      };

      this.context.characteristicDescriptors.set(char.uuid, descriptor);
      this.context.characteristics.set(char.uuid, char);
      discovered.push(descriptor);

      this.reportProgress({ progress: 90, message: `Caractéristique: ${char.uuid}`, log: true });

      // Notifications
      if ((descriptor.notify || descriptor.indicate) && config.enableNotificationsByDefault) {
        await this.setupNotifications(char, descriptor);
      }

      // Lecture initiale
      if (descriptor.read && config.readInitialValues) {
        try {
          const value = await char.readValue();
          this.emitData(char, value, 'read');
        } catch {
          // Ignore read errors
        }
      }
    }

    await this.dispatch({ type: 'CHARACTERISTICS_READY', characteristics: discovered });
  }

  private async setupNotifications(
    characteristic: BluetoothRemoteGATTCharacteristic,
    descriptor: CharacteristicDescriptor
  ): Promise<void> {
    this.reportProgress({ progress: 92, message: `Activation notifications: ${descriptor.uuid}`, log: true });

    await characteristic.startNotifications();

    const listener = (event: Event) => {
      const target = event.target as BluetoothRemoteGATTCharacteristic;
      if (target.value) {
        this.emitData(characteristic, target.value, 'notification');
      }
    };

    characteristic.addEventListener('characteristicvaluechanged', listener);

    // Cleanup
    this.context.notificationCleanups.push(async () => {
      characteristic.removeEventListener('characteristicvaluechanged', listener);
      try { await characteristic.stopNotifications(); } catch {}
    });
  }

  // ============================================================================
  // Private - Data Emission
  // ============================================================================

  private emitData(characteristic: BluetoothRemoteGATTCharacteristic, value: DataView, type: 'notification' | 'indication' | 'read'): void {
    const bytes = Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
    const measurement: RawBLEMeasurement = {
      uuid: characteristic.uuid,
      type,
      bytes,
      hex: bytes.map(b => b.toString(16).padStart(2, '0')).join(' '),
      timestamp: Date.now()
    };

    this.context.lastActivityAt = Date.now();
    this.eventEmitter.emit('data', measurement);
    this.callbacks.onData?.(measurement);
  }

  // ============================================================================
  // Private - Progress & Error
  // ============================================================================

  private reportProgress(update: Partial<ProgressUpdate> & { stage?: ConnectionState }): void {
    const fullUpdate: ProgressUpdate = {
      progress: update.progress ?? 0,
      message: update.message ?? '',
      log: update.log ?? false,
      stage: update.stage ?? this.state,
      metadata: update.metadata
    };

    this.context.onProgress?.(fullUpdate);
    this.eventEmitter.emit('progress', fullUpdate);
    this.callbacks.onProgress?.(fullUpdate);
  }

  private async handleError(error: BLEError): Promise<TransitionResult> {
    this.reportProgress({
      progress: 0,
      message: error.userMessage,
      log: true,
      stage: 'error'
    });

    this.eventEmitter.emit('error', error);
    this.callbacks.onError?.(error);

    await this.dispatch({ type: 'ERROR', error });
    return { success: false, newState: this.state, error };
  }

  // ============================================================================
  // Private - Cleanup & Helpers
  // ============================================================================

  private async cleanup(): Promise<void> {
    // Nettoyer notifications
    for (const cleanup of this.context.notificationCleanups) {
      try { await cleanup(); } catch {}
    }
    this.context.notificationCleanups = [];

    // Déconnecter GATT
    if (this.context.device?.gatt?.connected) {
      this.context.device.gatt.disconnect();
    }

    this.context.device = null;
    this.context.server = null;
    this.context.targetService = null;
    this.context.characteristics.clear();
    this.context.characteristicDescriptors.clear();
  }

  private buildConnectionInfo(device: BLEDevice, scanMethod: 'le-scan' | 'chooser-only' | 'hybrid'): ConnectionInfo {
    return {
      device,
      scanMethod,
      candidatesCount: 0, // TODO: passer depuis scan result
      servicesCount: this.context.services.size,
      targetServiceUUID: this.context.targetService!.uuid,
      characteristics: Array.from(this.context.characteristicDescriptors.values()),
      mtu: this.context.mtu,
      connectedAt: Date.now()
    };
  }

}
