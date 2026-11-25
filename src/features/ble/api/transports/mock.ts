/**
 * Mock Transport BLE - Pour tests et développement sans matériel
 * Simule appareils, connexions, données IMU réalistes
 */

import {
  createUUID,
  type BLEDevice,
  type BLEAdvertisement,
  type RequestDeviceFilters,
  type UUID,
  type CharacteristicDescriptor,
  type GATTService,
  type ProgressUpdate,
  type RawBLEMeasurement,
  type BluetoothDevice,
  type BluetoothRemoteGATTServer,
  type BluetoothRemoteGATTService,
  type BluetoothRemoteGATTCharacteristic,
  type BluetoothAdvertisingEvent
} from '../../../../shared/types/ble';
import type {
  BLETransport,
  TransportScanOptions,
  TransportScanResult,
  TransportDevice,
  TransportGATTConnection,
  NotificationSubscription
} from '../ble-transport';
import { createEventEmitter } from '../../../../shared/utils/event-emitter';
import { IMU_NAME_HINTS } from '../../config/ble-constants';

// ============================================================================
// Types Mock
// ============================================================================

interface MockDeviceConfig {
  id: string;
  name: string;
  uuids: UUID[];
  rssi: number;
  services: MockServiceConfig[];
  connectDelay?: number;
  disconnectAfter?: number; // ms avant déconnexion auto
  dataInterval?: number;    // intervalle envoi données
  dataFormat?: 'float32x6' | 'int16x6' | 'quaternion' | 'ascii';
}

interface MockServiceConfig {
  uuid: UUID;
  isPrimary: boolean;
  characteristics: MockCharacteristicConfig[];
}

interface MockCharacteristicConfig {
  uuid: UUID;
  properties: {
    broadcast: boolean;
    read: boolean;
    writeWithoutResponse: boolean;
    write: boolean;
    notify: boolean;
    indicate: boolean;
    authenticatedSignedWrites: boolean;
    reliableWrite: boolean;
    writableAuxiliaries: boolean;
  };
  initialValue?: DataView;
}

type MockDataGenerator = (timestamp: number) => RawBLEMeasurement;

// ============================================================================
// Mock Transport
// ============================================================================

export class MockBLETransport implements BLETransport {
  readonly name = 'mock';
  readonly isSupported = true;

  private devices = new Map<string, MockDeviceConfig>();
  private connectedDevice: MockDeviceConfig | null = null;
  private connectionState: 'idle' | 'connecting' | 'connected' | 'disconnecting' = 'idle';
  private dataInterval: ReturnType<typeof setInterval> | null = null;
  private disconnectTimeout: ReturnType<typeof setTimeout> | null = null;

  // Event emitters
  private advertisementEmitter = createEventEmitter<{ advertisement: BLEAdvertisement }>();
  private availabilityEmitter = createEventEmitter<{ available: boolean }>();

  // Callbacks actifs
  private onDataCallback: ((data: DataView) => void) | null = null;
  private onDisconnectedCallback: ((reason: string) => void) | null = null;
  private scanProgressCallback: ((update: ProgressUpdate) => void) | null = null;

  constructor() {
    this.seedDefaultDevices();
  }

  // ============================================================================
  // Configuration Devices
  // ============================================================================

  /** Ajoute un device mock */
  addDevice(config: Partial<MockDeviceConfig> & { id: string; name: string }): this {
    const defaultConfig: MockDeviceConfig = {
      id: config.id,
      name: config.name,
      uuids: config.uuids ?? [createUUID('19b10000-e8f2-537e-4f6c-d104768a1214')],
      rssi: config.rssi ?? -45,
      services: config.services ?? this.createDefaultServices(),
      connectDelay: config.connectDelay ?? 500,
      disconnectAfter: config.disconnectAfter,
      dataInterval: config.dataInterval ?? 50,
      dataFormat: config.dataFormat ?? 'float32x6'
    };
    this.devices.set(config.id, defaultConfig);
    return this;
  }

  /** Supprime un device */
  removeDevice(id: string): boolean {
    return this.devices.delete(id);
  }

  /** Vide tous les devices */
  clearDevices(): this {
    this.devices.clear();
    return this;
  }

  /** Pré-remplit avec devices par défaut */
  private seedDefaultDevices(): void {
    this
      .addDevice({
        id: 'mock-imu-001',
        name: 'Kineo IMU Pro',
        uuids: [createUUID('19b10000-e8f2-537e-4f6c-d104768a1214')],
        rssi: -42,
        dataFormat: 'float32x6'
      })
      .addDevice({
        id: 'mock-imu-002',
        name: 'MPU6050 Sensor',
        uuids: [createUUID('19b10000-e8f2-537e-4f6c-d104768a1214')],
        rssi: -58,
        dataFormat: 'int16x6'
      })
      .addDevice({
        id: 'mock-imu-003',
        name: 'BNO085 IMU',
        uuids: [createUUID('19b10000-e8f2-537e-4f6c-d104768a1214')],
        rssi: -35,
        dataFormat: 'quaternion'
      })
      .addDevice({
        id: 'mock-other-001',
        name: 'Bluetooth Speaker',
        uuids: [createUUID('00001800-0000-1000-8000-00805f9b34fb')],
        rssi: -65
      });
  }

  private createDefaultServices(): MockServiceConfig[] {
    return [{
      uuid: createUUID('19b10000-e8f2-537e-4f6c-d104768a1214'),
      isPrimary: true,
      characteristics: [
        {
          uuid: createUUID('19b10001-e8f2-537e-4f6c-d104768a1214'),
          properties: { broadcast: false, read: true, writeWithoutResponse: false, write: false, notify: true, indicate: false, authenticatedSignedWrites: false, reliableWrite: false, writableAuxiliaries: false }
        },
        {
          uuid: createUUID('19b10002-e8f2-537e-4f6c-d104768a1214'),
          properties: { broadcast: false, read: true, writeWithoutResponse: false, write: false, notify: true, indicate: false, authenticatedSignedWrites: false, reliableWrite: false, writableAuxiliaries: false }
        },
        {
          uuid: createUUID('19b10003-e8f2-537e-4f6c-d104768a1214'),
          properties: { broadcast: false, read: true, writeWithoutResponse: false, write: false, notify: true, indicate: false, authenticatedSignedWrites: false, reliableWrite: false, writableAuxiliaries: false }
        }
      ]
    }];
  }

  // ============================================================================
  // Scan & Découverte
  // ============================================================================

  async scan(options: TransportScanOptions = {}): Promise<TransportScanResult> {
    const startTime = Date.now();
    const onProgress = options.onProgress ?? (() => {});
    this.scanProgressCallback = onProgress;

    const candidates = Array.from(this.devices.values());
    const isImuLike = (name: string) => IMU_NAME_HINTS.some(h => name.toLowerCase().includes(h));

    // Filtrer si requestDeviceFilters fourni
    let filtered = candidates;
    if (options.requestDeviceFilters?.filters) {
      filtered = candidates.filter(d => {
        return options.requestDeviceFilters!.filters!.some(f => {
          if (f.namePrefix) return d.name.toLowerCase().startsWith(f.namePrefix.toLowerCase());
          if (f.services) return f.services.some(s => {
            const serviceStr = typeof s === 'string' ? s.toLowerCase() : `0x${s.toString(16)}`;
            return d.uuids.includes(serviceStr as UUID);
          });
          return true;
        });
      });
    }

    // Simuler progression scan
    onProgress({ progress: 10, message: 'Démarrage scan mock...', log: true });
    await this.sleep(200);
    onProgress({ progress: 30, message: 'Analyse environnement...', log: false });
    await this.sleep(300);
    onProgress({ progress: 60, message: `Détecté ${filtered.length} appareil(s)`, log: true });
    await this.sleep(200);
    onProgress({ progress: 100, message: 'Scan terminé', log: true });

    // Émettre advertisements pour chaque device
    for (const device of filtered) {
      const adv: BLEAdvertisement = {
        device: {
          id: device.id,
          name: device.name,
          uuids: device.uuids,
          rssi: device.rssi
        },
        rssi: device.rssi,
        uuids: device.uuids,
        timestamp: Date.now()
      };
      this.advertisementEmitter.emit('advertisement', adv);
    }

    return {
      method: 'le-scan',
      devices: filtered.map(d => ({
        id: d.id,
        name: d.name,
        uuids: d.uuids,
        rssi: d.rssi,
        gatt: undefined
      })),
      durationMs: Date.now() - startTime
    };
  }

  async requestDevice(filters: RequestDeviceFilters): Promise<TransportDevice> {
    const result = await this.scan({ requestDeviceFilters: filters });
    if (result.devices.length === 0) {
      throw new Error('No device found matching filters');
    }
    // Simuler sélection utilisateur (premier device IMU-like)
    const imuDevice = result.devices.find(d => IMU_NAME_HINTS.some(h => d.name!.toLowerCase().includes(h)));
    return imuDevice!;
  }

  stopScan(): void {
    this.scanProgressCallback = null;
  }

  // ============================================================================
  // Connexion GATT
  // ============================================================================

  async connect(device: TransportDevice): Promise<TransportGATTConnection> {
    if (this.connectionState !== 'idle') {
      throw new Error('Already connecting or connected');
    }

    this.connectionState = 'connecting';
    const config = this.devices.get(device.id);
    if (!config) {
      throw new Error(`Device ${device.id} not found in mock registry`);
    }

    // Simuler délai connexion
    await this.sleep(config.connectDelay ?? 500);

    this.connectedDevice = config;
    this.connectionState = 'connected';

    // Configurer auto-déconnexion si définie
    if (config.disconnectAfter) {
      this.disconnectTimeout = setTimeout(() => {
        this.simulateDisconnect('device_out_of_range');
      }, config.disconnectAfter);
    }

    // Démarrer envoi données périodique
    this.startDataGeneration(config);

    // Construire services mock
    const services = new Map<UUID, GATTService>();
    for (const svc of config.services) {
      const chars = new Map<UUID, CharacteristicDescriptor>();
      for (const char of svc.characteristics) {
        const props = char.properties;
        chars.set(char.uuid, {
          uuid: char.uuid,
          properties: props,
          read: props.read,
          notify: props.notify,
          indicate: props.indicate,
          write: props.write
        });
      }
      services.set(svc.uuid, {
        uuid: svc.uuid,
        isPrimary: svc.isPrimary,
        characteristics: chars,
        includedServices: []
      });
    }

    return {
      device,
      server: this.createMockGATTServer(),
      mtu: 247,
      services,
      getPrimaryService: async (uuid: UUID) => {
        const svc = services.get(uuid);
        if (!svc) throw new Error(`Service ${uuid} not found`);
        return this.createMockGATTService(svc);
      },
      getPrimaryServices: async () => Array.from(services.values()).map(s => this.createMockGATTService(s)),
      onDisconnected: (handler: (reason: string) => void) => {
        this.onDisconnectedCallback = handler;
        return () => { this.onDisconnectedCallback = null; };
      }
    };
  }

  async disconnect(device: TransportDevice): Promise<void> {
    if (this.connectionState === 'idle' || this.connectionState === 'disconnecting') return;

    this.connectionState = 'disconnecting';
    this.stopDataGeneration();

    if (this.disconnectTimeout) {
      clearTimeout(this.disconnectTimeout);
      this.disconnectTimeout = null;
    }

    this.connectedDevice = null;
    this.connectionState = 'idle';

    if (this.onDisconnectedCallback) {
      this.onDisconnectedCallback('user_requested');
    }
  }

  // ============================================================================
  // Caractéristiques
  // ============================================================================

  async startNotifications(
    characteristic: BluetoothRemoteGATTCharacteristic,
    onData: (data: DataView) => void
  ): Promise<NotificationSubscription> {
    this.onDataCallback = onData;
    return {
      characteristic,
      unsubscribe: async () => {
        this.onDataCallback = null;
      }
    };
  }

  async stopNotifications(characteristic: BluetoothRemoteGATTCharacteristic): Promise<void> {
    this.onDataCallback = null;
  }

  async readValue(characteristic: BluetoothRemoteGATTCharacteristic): Promise<DataView> {
    // Retourner valeur initiale mock
    const buffer = new ArrayBuffer(24);
    const view = new DataView(buffer);
    for (let i = 0; i < 6; i++) {
      view.setFloat32(i * 4, (Math.random() - 0.5) * 2, true);
    }
    return view;
  }

  async writeValue(characteristic: BluetoothRemoteGATTCharacteristic, value: BufferSource): Promise<void> {
    // Mock: juste valider
    console.log('[Mock] Write value:', new Uint8Array(value as ArrayBuffer));
  }

  // ============================================================================
  // Événements
  // ============================================================================

  onAdvertisement(handler: (adv: BLEAdvertisement) => void): () => void {
    return this.advertisementEmitter.on('advertisement', handler);
  }

  onAvailabilityChange(handler: (available: boolean) => void): () => void {
    return this.availabilityEmitter.on('available', handler);
  }

  // ============================================================================
  // Génération Données Mock
  // ============================================================================

  private startDataGeneration(config: MockDeviceConfig): void {
    const interval = config.dataInterval ?? 50;
    let timestamp = Date.now();

    this.dataInterval = setInterval(() => {
      if (!this.onDataCallback || this.connectionState !== 'connected') return;

      timestamp = Date.now();
      const measurement = this.generateMeasurement(config, timestamp);

      // Convertir en DataView
      const bytes = measurement.bytes;
      const buffer = new Uint8Array(bytes).buffer;
      const view = new DataView(buffer);

      this.onDataCallback(view);
    }, interval);
  }

  private stopDataGeneration(): void {
    if (this.dataInterval) {
      clearInterval(this.dataInterval);
      this.dataInterval = null;
    }
  }

  private generateMeasurement(config: MockDeviceConfig, timestamp: number): RawBLEMeasurement {
    const format = config.dataFormat ?? 'float32x6';
    let bytes: number[] = [];
    let uuid = config.uuids[0];

    switch (format) {
      case 'float32x6': {
        // 6 float32: ax, ay, az, gx, gy, gz
        const buffer = new ArrayBuffer(24);
        const view = new DataView(buffer);
        const t = timestamp / 1000;
        view.setFloat32(0, Math.sin(t) * 0.5, true);      // ax
        view.setFloat32(4, Math.cos(t) * 0.5, true);      // ay
        view.setFloat32(8, 1.0 + Math.sin(t * 0.5) * 0.1, true); // az ~1g
        view.setFloat32(12, Math.sin(t * 2) * 50, true);  // gx
        view.setFloat32(16, Math.cos(t * 2) * 50, true);  // gy
        view.setFloat32(20, Math.sin(t * 3) * 30, true);  // gz
        bytes = Array.from(new Uint8Array(buffer));
        uuid = createUUID('19b10001-e8f2-537e-4f6c-d104768a1214');
        break;
      }

      case 'int16x6': {
        // 6 int16: ax, ay, az, gx, gy, gz (scale 16384/131)
        const buffer = new ArrayBuffer(12);
        const view = new DataView(buffer);
        const t = timestamp / 1000;
        view.setInt16(0, Math.round(Math.sin(t) * 0.5 * 16384), true);
        view.setInt16(2, Math.round(Math.cos(t) * 0.5 * 16384), true);
        view.setInt16(4, Math.round((1.0 + Math.sin(t * 0.5) * 0.1) * 16384), true);
        view.setInt16(6, Math.round(Math.sin(t * 2) * 50 * 131), true);
        view.setInt16(8, Math.round(Math.cos(t * 2) * 50 * 131), true);
        view.setInt16(10, Math.round(Math.sin(t * 3) * 30 * 131), true);
        bytes = Array.from(new Uint8Array(buffer));
        uuid = createUUID('19b10001-e8f2-537e-4f6c-d104768a1214');
        break;
      }

      case 'quaternion': {
        // 4 float32: qw, qx, qy, qz
        const buffer = new ArrayBuffer(16);
        const view = new DataView(buffer);
        const t = timestamp / 1000;
        const roll = Math.sin(t) * 0.5;
        const pitch = Math.cos(t) * 0.3;
        const yaw = t * 0.5;
        const cr = Math.cos(roll * 0.5), sr = Math.sin(roll * 0.5);
        const cp = Math.cos(pitch * 0.5), sp = Math.sin(pitch * 0.5);
        const cy = Math.cos(yaw * 0.5), sy = Math.sin(yaw * 0.5);
        view.setFloat32(0, cr * cp * cy + sr * sp * sy, true); // qw
        view.setFloat32(4, sr * cp * cy - cr * sp * sy, true); // qx
        view.setFloat32(8, cr * sp * cy + sr * cp * sy, true); // qy
        view.setFloat32(12, cr * cp * sy - sr * sp * cy, true); // qz
        bytes = Array.from(new Uint8Array(buffer));
        uuid = createUUID('19b10002-e8f2-537e-4f6c-d104768a1214');
        break;
      }

      case 'ascii': {
        const t = timestamp / 1000;
        const ax = Math.sin(t) * 0.5;
        const ay = Math.cos(t) * 0.5;
        const az = 1.0 + Math.sin(t * 0.5) * 0.1;
        const gx = Math.sin(t * 2) * 50;
        const gy = Math.cos(t * 2) * 50;
        const gz = Math.sin(t * 3) * 30;
        const text = `${ax.toFixed(3)},${ay.toFixed(3)},${az.toFixed(3)},${gx.toFixed(1)},${gy.toFixed(1)},${gz.toFixed(1)}\n`;
        bytes = Array.from(new TextEncoder().encode(text));
        uuid = createUUID('19b10001-e8f2-537e-4f6c-d104768a1214');
        break;
      }
    }

    return {
      uuid,
      type: 'notification',
      bytes,
      hex: bytes.map(b => b.toString(16).padStart(2, '0')).join(' '),
      timestamp
    };
  }

  private simulateDisconnect(reason: string): void {
    if (this.connectionState === 'connected') {
      this.connectionState = 'disconnecting';
      this.stopDataGeneration();
      this.connectedDevice = null;
      this.connectionState = 'idle';

      if (this.onDisconnectedCallback) {
        this.onDisconnectedCallback(reason);
      }
    }
  }

  // ============================================================================
  // Mock GATT Objects
  // ============================================================================

  private createMockGATTServer(): BluetoothRemoteGATTServer {
    return {
      connected: true,
      device: {} as BluetoothDevice,
      getPrimaryService: async () => { throw new Error('Use connection.getPrimaryService'); },
      getPrimaryServices: async () => { throw new Error('Use connection.getPrimaryServices'); },
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true
    } as unknown as BluetoothRemoteGATTServer;
  }

  private createMockGATTService(svc: GATTService): BluetoothRemoteGATTService {
    return {
      uuid: svc.uuid,
      isPrimary: svc.isPrimary,
      device: {} as BluetoothDevice,
      getCharacteristic: async () => { throw new Error('Not implemented'); },
      getCharacteristics: async () => {
        return Array.from(svc.characteristics.values()).map(c => ({
          uuid: c.uuid,
          properties: {
            read: c.read,
            write: c.write,
            notify: c.notify,
            indicate: c.indicate,
            broadcast: false,
            writeWithoutResponse: false,
            authenticatedSignedWrites: false,
            reliableWrite: false,
            writableAuxiliaries: false
          },
          value: null,
          service: {} as BluetoothRemoteGATTService,
          startNotifications: async () => {},
          stopNotifications: async () => {},
          readValue: async () => new DataView(new ArrayBuffer(0)),
          writeValue: async () => {},
          writeValueWithoutResponse: async () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => true
        })) as unknown as BluetoothRemoteGATTCharacteristic[];
      },
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true
    } as unknown as BluetoothRemoteGATTService;
  }

  // ============================================================================
  // Utilitaires
  // ============================================================================

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /** Force envoi d'une mesure custom (pour tests) */
  pushMeasurement(measurement: RawBLEMeasurement): void {
    if (this.onDataCallback) {
      const buffer = new Uint8Array(measurement.bytes).buffer;
      this.onDataCallback(new DataView(buffer));
    }
  }

  /** Simule déconnexion immédiate */
  forceDisconnect(reason = 'user_requested'): void {
    this.simulateDisconnect(reason);
  }

  /** Reset complet */
  reset(): void {
    this.stopDataGeneration();
    if (this.disconnectTimeout) clearTimeout(this.disconnectTimeout);
    this.connectedDevice = null;
    this.connectionState = 'idle';
    this.onDataCallback = null;
    this.onDisconnectedCallback = null;
    this.devices.clear();
    this.seedDefaultDevices();
  }
}

// ============================================================================
// Factory
// ============================================================================

let _mockInstance: MockBLETransport | null = null;

export function getMockBLETransport(): MockBLETransport {
  if (!_mockInstance) {
    _mockInstance = new MockBLETransport();
  }
  return _mockInstance;
}

export function createMockBLETransport(): MockBLETransport {
  return new MockBLETransport();
}