/**
 * Connection Context - État partagé mutable pendant le cycle de vie
 * Encapsule device, server, characteristics, cleanups
 */

import type {
  ConnectionContext,
  BLEDevice,
  CharacteristicDescriptor,
  GATTService,
  ProgressCallback,
  RawDataCallback,
  UUID,
  ConnectionInfo
} from '../../../shared/types/connection';
import type { BluetoothRemoteGATTServer, BluetoothRemoteGATTService, BluetoothRemoteGATTCharacteristic } from '../../../shared/types/ble';

// ============================================================================
// Connection Context Class
// ============================================================================

export class ConnectionContextManager {
  private context: ConnectionContext;

  constructor() {
    this.context = this.createInitialContext();
  }

  private createInitialContext(): ConnectionContext {
    return {
      device: null,
      server: null,
      mtu: 247,
      targetService: null,
      services: new Map(),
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
  // Getters
  // ============================================================================

  getContext(): Readonly<ConnectionContext> {
    return this.context;
  }

  getMutableContext(): ConnectionContext {
    return this.context;
  }

  get device(): BLEDevice | null { return this.context.device; }
  get server(): BluetoothRemoteGATTServer | null { return this.context.server; }
  get mtu(): number { return this.context.mtu; }
  get targetService(): BluetoothRemoteGATTService | null { return this.context.targetService; }
  get services(): ReadonlyMap<UUID, GATTService> { return this.context.services; }
  get characteristics(): ReadonlyMap<UUID, BluetoothRemoteGATTCharacteristic> { return this.context.characteristics; }
  get characteristicDescriptors(): ReadonlyMap<UUID, CharacteristicDescriptor> { return this.context.characteristicDescriptors; }
  get onProgress(): ProgressCallback | null { return this.context.onProgress; }
  get onData(): RawDataCallback | null { return this.context.onData; }
  get onDisconnected(): (() => void) | null { return this.context.onDisconnected; }
  get notificationCleanups(): ReadonlyArray<() => Promise<void>> { return this.context.notificationCleanups; }
  get abortController(): AbortController { return this.context.abortController; }
  get reconnectionAttempt(): number { return this.context.reconnectionAttempt; }
  get lastKnownConfig(): any { return this.context.lastKnownConfig; }
  get connectedAt(): number | null { return this.context.connectedAt; }
  get lastActivityAt(): number { return this.context.lastActivityAt; }

  // ============================================================================
  // Setters
  // ============================================================================

  setDevice(device: BLEDevice | null): void { this.context.device = device; }
  setServer(server: BluetoothRemoteGATTServer | null): void { this.context.server = server; }
  setMTU(mtu: number): void { this.context.mtu = mtu; }
  setTargetService(service: BluetoothRemoteGATTService | null): void { this.context.targetService = service; }
  setOnProgress(cb: ProgressCallback | null): void { this.context.onProgress = cb; }
  setOnData(cb: RawDataCallback | null): void { this.context.onData = cb; }
  setOnDisconnected(cb: (() => void) | null): void { this.context.onDisconnected = cb; }
  setLastKnownConfig(config: any): void { this.context.lastKnownConfig = config; }
  setConnectedAt(time: number): void { this.context.connectedAt = time; }
  updateLastActivity(): void { this.context.lastActivityAt = Date.now(); }
  incrementReconnectionAttempt(): void { this.context.reconnectionAttempt++; }
  resetReconnectionAttempt(): void { this.context.reconnectionAttempt = 0; }

  // ============================================================================
  // Services & Characteristics Management
  // ============================================================================

  addService(service: GATTService): void {
    this.context.services.set(service.uuid, service);
  }

  getService(uuid: UUID): GATTService | undefined {
    return this.context.services.get(uuid);
  }

  addCharacteristic(uuid: UUID, characteristic: BluetoothRemoteGATTCharacteristic): void {
    this.context.characteristics.set(uuid, characteristic);
  }

  getCharacteristic(uuid: UUID): BluetoothRemoteGATTCharacteristic | undefined {
    return this.context.characteristics.get(uuid);
  }

  addCharacteristicDescriptor(descriptor: CharacteristicDescriptor): void {
    this.context.characteristicDescriptors.set(descriptor.uuid, descriptor);
  }

  getCharacteristicDescriptor(uuid: UUID): CharacteristicDescriptor | undefined {
    return this.context.characteristicDescriptors.get(uuid);
  }

  // ============================================================================
  // Cleanup Management
  // ============================================================================

  addNotificationCleanup(cleanup: () => Promise<void>): void {
    this.context.notificationCleanups.push(cleanup);
  }

  async runCleanups(): Promise<void> {
    const cleanups = [...this.context.notificationCleanups];
    this.context.notificationCleanups = [];

    for (const cleanup of cleanups) {
      try {
        await cleanup();
      } catch (error) {
        console.warn('[ConnectionContext] Cleanup failed:', error);
      }
    }
  }

  // ============================================================================
  // Abort Controller
  // ============================================================================

  createAbortController(): AbortController {
    this.context.abortController = new AbortController();
    return this.context.abortController;
  }

  abort(reason?: string): void {
    this.context.abortController.abort(reason);
  }

  getAbortSignal(): AbortSignal {
    return this.context.abortController.signal;
  }

  // ============================================================================
  // Reset & Build Info
  // ============================================================================

  reset(): void {
    this.runCleanups();
    this.context = this.createInitialContext();
  }

  buildConnectionInfo(scanMethod: 'le-scan' | 'chooser-only' | 'hybrid', candidatesCount: number): ConnectionInfo | null {
    if (!this.context.device || !this.context.targetService) return null;

    return {
      device: this.context.device,
      scanMethod,
      candidatesCount,
      servicesCount: this.context.services.size,
      targetServiceUUID: this.context.targetService.uuid,
      characteristics: Array.from(this.context.characteristicDescriptors.values()),
      mtu: this.context.mtu,
      connectedAt: this.context.connectedAt ?? Date.now()
    };
  }

  // ============================================================================
  // Serialization (pour debug/persistance)
  // ============================================================================

  toJSON(): object {
    return {
      state: {
        device: this.context.device ? {
          id: this.context.device.id,
          name: this.context.device.name,
          rssi: this.context.device.rssi
        } : null,
        connected: !!this.context.server,
        mtu: this.context.mtu,
        targetService: this.context.targetService?.uuid ?? null,
        servicesCount: this.context.services.size,
        characteristicsCount: this.context.characteristics.size,
        notificationCleanupsCount: this.context.notificationCleanups.length,
        reconnectionAttempt: this.context.reconnectionAttempt,
        connectedAt: this.context.connectedAt,
        lastActivityAt: this.context.lastActivityAt
      }
    };
  }
}

// ============================================================================
// Factory
// ============================================================================

export function createConnectionContext(): ConnectionContextManager {
  return new ConnectionContextManager();
}