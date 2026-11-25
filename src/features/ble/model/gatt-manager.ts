/**
 * GATT Manager - Abstraction découvertes services & configuration caractéristiques
 * Sépare la logique GATT de la FSM pour testabilité et réutilisation
 */

import type {
  UUID,
  CharacteristicDescriptor,
  GATTService,
  ServiceDiscoveryResult,
  CharacteristicConfigResult
} from '../../../shared/types/connection';
import type { BluetoothRemoteGATTService, BluetoothRemoteGATTServer, BluetoothRemoteGATTCharacteristic } from '../../../shared/types/ble';
import { BLEError, ServiceDiscoveryError, CharacteristicConfigError, NotificationStartError, ReadValueError, isBLEError } from '../../../shared/errors/ble-errors';
import { BLE_TIMEOUTS } from '../config/ble-constants';
import { withTransportTimeout } from '../api/ble-transport';

// ============================================================================
// GATT Manager Implementation
// ============================================================================

export interface GATTManagerOptions {
  targetServiceUUID: UUID;
  enableNotificationsByDefault: boolean;
  readInitialValues: boolean;
  onProgress?: (update: { progress: number; message: string; log?: boolean }) => void;
}

export class GATTManager {
  private options: GATTManagerOptions;
  private discoveredServices = new Map<UUID, GATTService>();
  private configuredCharacteristics = new Map<UUID, CharacteristicDescriptor>();
  private notificationCleanups: Array<() => Promise<void>> = [];

  constructor(options: GATTManagerOptions) {
    this.options = options;
  }

  // ============================================================================
  // Service Discovery
  // ============================================================================

  /**
   * Découvre les services et identifie le service cible
   */
  async discoverServices(server: BluetoothRemoteGATTServer): Promise<ServiceDiscoveryResult> {
    this.reportProgress({ progress: 80, message: 'Découverte services BLE...', log: true });

    let targetService: BluetoothRemoteGATTService | null = null;
    let fallbackUsed = false;

    // 1. Tentative service cible direct
    try {
      targetService = await withTransportTimeout(
        server.getPrimaryService(this.options.targetServiceUUID),
        BLE_TIMEOUTS.serviceDiscoveryMs,
        'getPrimaryService(target)'
      );
      this.reportProgress({ progress: 82, message: `Service cible trouvé: ${this.options.targetServiceUUID}`, log: true });
    } catch {
      // 2. Fallback: scan complet
      this.reportProgress({ progress: 84, message: 'Service cible absent, exploration complète...', log: true });
      fallbackUsed = true;

      const services = await withTransportTimeout(
        server.getPrimaryServices(),
        BLE_TIMEOUTS.serviceDiscoveryMs,
        'getPrimaryServices'
      );

      for (const service of services) {
        const characteristics = await service.getCharacteristics();
        const hasDataCharacteristic = characteristics.some(c =>
          c.properties.notify || c.properties.indicate || c.properties.read
        );

        if (hasDataCharacteristic) {
          targetService = service;
          this.reportProgress({ progress: 86, message: `Service fallback: ${service.uuid}`, log: true });
          break;
        }
      }

      if (!targetService) {
        throw new ServiceDiscoveryError('Aucun service compatible READ/NOTIFY trouvé', {
          targetUUID: this.options.targetServiceUUID,
          availableServices: services.map(s => s.uuid)
        });
      }
    }

    // 3. Découvrir caractéristiques du service cible
    const characteristics = await targetService.getCharacteristics();
    const serviceInfo: GATTService = {
      uuid: targetService.uuid,
      isPrimary: targetService.isPrimary,
      characteristics: new Map(),
      includedServices: []
    };

    for (const char of characteristics) {
      const descriptor: CharacteristicDescriptor = {
        uuid: char.uuid,
        read: char.properties.read,
        notify: char.properties.notify,
        indicate: char.properties.indicate,
        write: char.properties.write
      };
      serviceInfo.characteristics.set(char.uuid, descriptor);
    }

    this.discoveredServices.set(targetService.uuid, serviceInfo);

    return {
      targetService,
      allServices: Array.from(this.discoveredServices.values()),
      fallbackUsed
    };
  }

  // ============================================================================
  // Characteristic Configuration
  // ============================================================================

  /**
   * Configure les caractéristiques (notifications, lecture initiale)
   */
  async configureCharacteristics(
    service: BluetoothRemoteGATTService,
    onData: (uuid: UUID, data: DataView, type: 'notification' | 'indication' | 'read') => void
  ): Promise<CharacteristicConfigResult> {
    this.reportProgress({ progress: 88, message: 'Configuration caractéristiques...', log: true });

    const characteristics = await service.getCharacteristics();
    const configured: CharacteristicDescriptor[] = [];
    const failed: { uuid: string; error: BLEError }[] = [];
    let notificationsStarted = 0;
    let initialValuesRead = 0;

    for (const characteristic of characteristics) {
      const descriptor: CharacteristicDescriptor = {
        uuid: characteristic.uuid,
        read: characteristic.properties.read,
        notify: characteristic.properties.notify,
        indicate: characteristic.properties.indicate,
        write: characteristic.properties.write
      };

      this.configuredCharacteristics.set(characteristic.uuid, descriptor);
      configured.push(descriptor);

      this.reportProgress({ progress: 90, message: `Caractéristique: ${characteristic.uuid}`, log: true });

      // Notifications
      if ((descriptor.notify || descriptor.indicate) && this.options.enableNotificationsByDefault) {
        try {
          await this.startNotifications(characteristic, onData);
          notificationsStarted++;
          this.reportProgress({ progress: 92, message: `Notifications activées: ${descriptor.uuid}`, log: true });
        } catch (error) {
          const bleError = isBLEError(error) ? error : new NotificationStartError(characteristic.uuid, error instanceof Error ? error : undefined);
          failed.push({ uuid: characteristic.uuid, error: bleError });
        }
      }

      // Lecture initiale
      if (descriptor.read && this.options.readInitialValues) {
        try {
          const value = await withTransportTimeout(
            characteristic.readValue(),
            BLE_TIMEOUTS.readValueMs,
            `readValue(${characteristic.uuid})`
          );
          onData(characteristic.uuid, value, 'read');
          initialValuesRead++;
        } catch (error) {
          const bleError = isBLEError(error) ? error : new ReadValueError(characteristic.uuid, error instanceof Error ? error : undefined);
          failed.push({ uuid: characteristic.uuid, error: bleError });
        }
      }
    }

    return {
      configured,
      failed,
      notificationsStarted,
      initialValuesRead
    };
  }

  // ============================================================================
  // Notification Management
  // ============================================================================

  /**
   * Active les notifications sur une caractéristique
   */
  async startNotifications(
    characteristic: BluetoothRemoteGATTCharacteristic,
    onData: (uuid: UUID, data: DataView, type: 'notification' | 'indication' | 'read') => void
  ): Promise<void> {
    await withTransportTimeout(
      characteristic.startNotifications(),
      BLE_TIMEOUTS.notificationStartMs,
      `startNotifications(${characteristic.uuid})`
    );

    const listener = (event: Event) => {
      const target = event.target as BluetoothRemoteGATTCharacteristic;
      if (target.value) {
        onData(target.uuid, target.value, 'notification');
      }
    };

    characteristic.addEventListener('characteristicvaluechanged', listener);

    // Enregistrer cleanup
    this.notificationCleanups.push(async () => {
      characteristic.removeEventListener('characteristicvaluechanged', listener);
      try { await characteristic.stopNotifications(); } catch {}
    });
  }

  /**
   * Arrête les notifications
   */
  async stopNotifications(characteristic: BluetoothRemoteGATTCharacteristic): Promise<void> {
    try {
      await characteristic.stopNotifications();
    } catch {
      // Ignore
    }
  }

  /**
   * Lit la valeur d'une caractéristique
   */
  async readValue(characteristic: BluetoothRemoteGATTCharacteristic): Promise<DataView> {
    return withTransportTimeout(
      characteristic.readValue(),
      BLE_TIMEOUTS.readValueMs,
      `readValue(${characteristic.uuid})`
    );
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  /** Nettoie toutes les notifications actives */
  async cleanup(): Promise<void> {
    for (const cleanup of this.notificationCleanups) {
      try { await cleanup(); } catch {}
    }
    this.notificationCleanups = [];
    this.configuredCharacteristics.clear();
    this.discoveredServices.clear();
  }

  /** Récupère les caractéristiques configurées */
  getConfiguredCharacteristics(): ReadonlyMap<UUID, CharacteristicDescriptor> {
    return this.configuredCharacteristics;
  }

  /** Récupère les services découverts */
  getDiscoveredServices(): ReadonlyMap<UUID, GATTService> {
    return this.discoveredServices;
  }

  // ============================================================================
  // Private
  // ============================================================================

  private reportProgress(update: { progress: number; message: string; log?: boolean }): void {
    this.options.onProgress?.(update);
  }
}

// ============================================================================
// Factory
// ============================================================================

export function createGATTManager(options: GATTManagerOptions): GATTManager {
  return new GATTManager(options);
}