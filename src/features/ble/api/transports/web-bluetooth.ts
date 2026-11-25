/**
 * Adapter WebBluetooth Natif
 * Implémentation complète de l'interface BLETransport
 */

import type {
  BLEDevice,
  BLEAdvertisement,
  RequestDeviceFilters,
  LEScanOptions,
  UUID,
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
  BluetoothAdvertisingEvent,
  BluetoothLEScan
} from '../../../../shared/types/ble';
import type {
  BLETransport,
  TransportScanOptions,
  TransportScanResult,
  TransportDevice,
  TransportGATTConnection,
  NotificationSubscription
} from '../ble-transport';
import {
  toTransportDevice,
  toBLEAdvertisement,
  withTransportTimeout,
  mapTransportError
} from '../ble-transport';
import { BLEError, mapDOMError } from '../../../../shared/errors/ble-errors';
import { BLE_TIMEOUTS } from '../../config/ble-constants';

// ============================================================================
// WebBluetooth Transport Implementation
// ============================================================================

export class WebBluetoothTransport implements BLETransport {
  readonly name = 'web-bluetooth';
  readonly isSupported: boolean;

  private activeScan: BluetoothLEScan | null = null;
  private advertisementHandlers = new Set<(adv: BLEAdvertisement) => void>();
  private availabilityHandlers = new Set<(available: boolean) => void>();
  private availabilityCheckInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.isSupported = this.checkSupport();
    this.startAvailabilityMonitoring();
  }

  private checkSupport(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      'bluetooth' in navigator &&
      'requestDevice' in navigator.bluetooth
    );
  }

  private startAvailabilityMonitoring(): void {
    if (!this.isSupported) return;

    const check = () => {
      const available = this.isSupported && navigator.bluetooth.getAvailability?.() !== false;
      this.availabilityHandlers.forEach(h => h(available));
    };

    // Check initial
    check();

    // Poll périodique (navigator.bluetooth.addEventListener('availabilitychange') pas partout)
    this.availabilityCheckInterval = setInterval(check, 5000);
  }

  // ============================================================================
  // Scan & Découverte
  // ============================================================================

  async scan(options: TransportScanOptions = {}): Promise<TransportScanResult> {
    if (!this.isSupported) {
      throw new BLEError('UNSUPPORTED_BROWSER', 'Web Bluetooth not supported', {
        recoverable: false,
        userMessage: 'Web Bluetooth non supporté'
      });
    }

    const useLEScan = options.acceptAllAdvertisements !== false && 'requestLEScan' in navigator.bluetooth;

    if (useLEScan) {
      return this.performLEScan(options);
    }

    return this.performChooserScan(options);
  }

  private async performLEScan(options: TransportScanOptions): Promise<TransportScanResult> {
    const startTime = Date.now();
    const devices = new Map<string, BLEDevice>();
    const advertisements: BLEAdvertisement[] = [];
    const duration = options.acceptAllAdvertisements ? 6000 : 3000;
    const tickMs = 300;
    const totalTicks = Math.ceil(duration / tickMs);
    let currentTick = 0;

    const onProgress = options.onProgress ?? (() => {});

    return new Promise((resolve, reject) => {
      const onAdvertisement = (event: BluetoothAdvertisingEvent) => {
        const adv = toBLEAdvertisement(event);
        advertisements.push(adv);

        const device = adv.device;
        devices.set(device.id, device);

        this.advertisementHandlers.forEach(h => h(adv));

        onProgress({
          progress: 20 + (devices.size / Math.max(1, totalTicks)) * 30,
          message: `Scan LE: ${devices.size} appareil(s) détecté(s)`,
          log: false
        });
      };

      let scan: BluetoothLEScan | null = null;

      (async () => {
        try {
          navigator.bluetooth.addEventListener('advertisementreceived', onAdvertisement);
          scan = await navigator.bluetooth.requestLEScan({
            acceptAllAdvertisements: true,
            keepRepeatedDevices: false
          });
          this.activeScan = scan;

          onProgress({ progress: 15, message: 'Scan LE actif', log: true });

          const tick = async () => {
            currentTick++;
            const progress = 15 + (currentTick / totalTicks) * 60;

            onProgress({
              progress,
              message: `Analyse BLE ${currentTick}/${totalTicks}`,
              log: currentTick === 1 || currentTick === totalTicks
            });

            if (currentTick >= totalTicks) {
              cleanup();
              resolve({
                method: 'le-scan',
                devices: Array.from(devices.values()),
                durationMs: Date.now() - startTime,
                advertisements
              });
              return;
            }

            await new Promise(r => setTimeout(r, tickMs));
            await tick();
          };

          await tick();
        } catch (error) {
          cleanup();
          // Fallback vers chooser si LE scan échoue
          if (options.requestDeviceFilters) {
            try {
              const fallback = await this.performChooserScan(options);
              resolve({ ...fallback, method: 'hybrid' });
            } catch {
              reject(mapTransportError(error));
            }
          } else {
            reject(mapTransportError(error));
          }
        }
      })();

      function cleanup() {
        scan?.stop();
        navigator.bluetooth.removeEventListener('advertisementreceived', onAdvertisement);
        this.activeScan = null;
      }
    });
  }

  private async performChooserScan(options: TransportScanOptions): Promise<TransportScanResult> {
    const startTime = Date.now();
    const onProgress = options.onProgress ?? (() => {});

    onProgress({ progress: 50, message: 'Ouverture du sélecteur système...', log: true });

    try {
      const filters = options.requestDeviceFilters?.filters;
      const optionalServices = options.requestDeviceFilters?.optionalServices ?? [];

      const device = await withTransportTimeout(
        navigator.bluetooth.requestDevice({
          filters,
          optionalServices: optionalServices.map(s =>
            typeof s === 'number' ? `0000${s.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb` : s
          ),
          acceptAllDevices: !filters || filters.length === 0
        }),
        BLE_TIMEOUTS.deviceSelectionMs,
        'requestDevice'
      );

      return {
        method: 'chooser',
        devices: [toTransportDevice(device)],
        durationMs: Date.now() - startTime
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotFoundError') {
        return {
          method: 'chooser',
          devices: [],
          durationMs: Date.now() - startTime
        };
      }
      throw mapTransportError(error);
    }
  }

  async requestDevice(filters: RequestDeviceFilters): Promise<TransportDevice> {
    const result = await this.scan({ requestDeviceFilters: filters });
    if (result.devices.length === 0) {
      throw new BLEError('DEVICE_NOT_FOUND', 'No device selected', {
        recoverable: true,
        userMessage: 'Aucun appareil sélectionné'
      });
    }
    return result.devices[0];
  }

  stopScan(): void {
    this.activeScan?.stop();
    this.activeScan = null;
  }

  // ============================================================================
  // Connexion GATT
  // ============================================================================

  async connect(device: TransportDevice): Promise<TransportGATTConnection> {
    if (!device.gatt) {
      throw new BLEError('INTERNAL_ERROR', 'Device has no GATT', { recoverable: false });
    }

    const server = await withTransportTimeout(
      device.gatt.connect(),
      BLE_TIMEOUTS.gattConnectMs,
      'gatt.connect'
    );

    // Négocier MTU si possible
    let mtu = 247;
    try {
      // @ts-ignore - MTU negotiation non standard
      if (server.requestMTU) {
        mtu = await server.requestMTU(247);
      }
    } catch {
      // Ignore MTU negotiation failure
    }

    const services = await this.discoverServices(server);

    return {
      device,
      server,
      mtu,
      services,
      getPrimaryService: (uuid: UUID) => server.getPrimaryService(uuid),
      getPrimaryServices: () => server.getPrimaryServices(),
      onDisconnected: (handler) => {
        device.gatt?.addEventListener('gattserverdisconnected', handler as EventListener);
        return () => device.gatt?.removeEventListener('gattserverdisconnected', handler as EventListener);
      }
    };
  }

  async disconnect(device: TransportDevice): Promise<void> {
    if (device.gatt?.connected) {
      device.gatt.disconnect();
    }
  }

  private async discoverServices(server: BluetoothRemoteGATTServer): Promise<ReadonlyMap<UUID, GATTService>> {
    const services = await withTransportTimeout(
      server.getPrimaryServices(),
      BLE_TIMEOUTS.serviceDiscoveryMs,
      'getPrimaryServices'
    );

    const serviceMap = new Map<UUID, GATTService>();

    for (const service of services) {
      const characteristics = await this.discoverCharacteristics(service);
      serviceMap.add(service.uuid.toLowerCase() as UUID, {
        uuid: service.uuid.toLowerCase() as UUID,
        isPrimary: service.isPrimary,
        characteristics,
        includedServices: []
      });
    }

    return serviceMap;
  }

  private async discoverCharacteristics(service: BluetoothRemoteGATTService): Promise<ReadonlyMap<UUID, CharacteristicDescriptor>> {
    const characteristics = await withTransportTimeout(
      service.getCharacteristics(),
      BLE_TIMEOUTS.characteristicsDiscoveryMs,
      'getCharacteristics'
    );

    const charMap = new Map<UUID, CharacteristicDescriptor>();

    for (const char of characteristics) {
      charMap.add(char.uuid.toLowerCase() as UUID, {
        uuid: char.uuid.toLowerCase() as UUID,
        read: char.properties.read,
        notify: char.properties.notify,
        indicate: char.properties.indicate,
        write: char.properties.write
      });
    }

    return charMap;
  }

  // ============================================================================
  // Caractéristiques
  // ============================================================================

  async startNotifications(
    characteristic: BluetoothRemoteGATTCharacteristic,
    onData: (data: DataView) => void
  ): Promise<NotificationSubscription> {
    await withTransportTimeout(
      characteristic.startNotifications(),
      BLE_TIMEOUTS.notificationStartMs,
      'startNotifications'
    );

    const listener = (event: Event) => {
      const target = event.target as BluetoothRemoteGATTCharacteristic;
      if (target.value) {
        onData(target.value);
      }
    };

    characteristic.addEventListener('characteristicvaluechanged', listener);

    return {
      characteristic,
      unsubscribe: async () => {
        characteristic.removeEventListener('characteristicvaluechanged', listener);
        try {
          await characteristic.stopNotifications();
        } catch {
          // Ignore stop errors
        }
      }
    };
  }

  async stopNotifications(characteristic: BluetoothRemoteGATTCharacteristic): Promise<void> {
    try {
      await characteristic.stopNotifications();
    } catch {
      // Ignore
    }
  }

  async readValue(characteristic: BluetoothRemoteGATTCharacteristic): Promise<DataView> {
    return withTransportTimeout(
      characteristic.readValue(),
      BLE_TIMEOUTS.readValueMs,
      'readValue'
    );
  }

  async writeValue(characteristic: BluetoothRemoteGATTCharacteristic, value: BufferSource): Promise<void> {
    await withTransportTimeout(
      characteristic.writeValue(value),
      BLE_TIMEOUTS.readValueMs,
      'writeValue'
    );
  }

  // ============================================================================
  // Événements Globaux
  // ============================================================================

  onAdvertisement(handler: (adv: BLEAdvertisement) => void): () => void {
    this.advertisementHandlers.add(handler);
    return () => this.advertisementHandlers.delete(handler);
  }

  onAvailabilityChange(handler: (available: boolean) => void): () => void {
    this.availabilityHandlers.add(handler);
    return () => this.availabilityHandlers.delete(handler);
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  destroy(): void {
    this.stopScan();
    this.advertisementHandlers.clear();
    this.availabilityHandlers.clear();
    if (this.availabilityCheckInterval) {
      clearInterval(this.availabilityCheckInterval);
    }
  }
}

// ============================================================================
// Factory
// ============================================================================

let _instance: WebBluetoothTransport | null = null;

export function getWebBluetoothTransport(): WebBluetoothTransport {
  if (!_instance) {
    _instance = new WebBluetoothTransport();
  }
  return _instance;
}

export function createWebBluetoothTransport(): WebBluetoothTransport {
  return new WebBluetoothTransport();
}