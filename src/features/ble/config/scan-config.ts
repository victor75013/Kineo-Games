/**
 * Configuration Stratégies de Scan
 * Définit les différentes approches de découverte d'appareils
 */

import type { ScanConfig, ScanMethod, BLEDevice, BLEAdvertisement } from '../../../shared/types/ble';
import type { UUID } from '../../../shared/types/ble';
import { DEFAULT_SCAN_CONFIG, IMU_NAME_HINTS, IMU_SERVICE_UUID } from './ble-constants';

// ============================================================================
// Types Stratégies
// ============================================================================

/** Résultat d'une stratégie de scan */
export interface ScanStrategyResult {
  readonly method: ScanMethod;
  readonly devices: readonly BLEDevice[];
  readonly durationMs: number;
  readonly advertisements?: readonly BLEAdvertisement[];
}

/** Interface stratégie de scan */
export interface ScanStrategy {
  readonly name: ScanMethod;
  readonly isSupported: () => boolean;
  execute(config: ScanConfig, onProgress?: (update: { progress: number; message: string }) => void): Promise<ScanStrategyResult>;
}

// ============================================================================
// Stratégie 1: LE Scan (requestLEScan) - Moderne, continu
// ============================================================================

export class LEScanStrategy implements ScanStrategy {
  readonly name = 'le-scan' as const;

  isSupported(): boolean {
    return 'requestLEScan' in navigator.bluetooth;
  }

  async execute(
    config: ScanConfig,
    onProgress?: (update: { progress: number; message: string }) => void
  ): Promise<ScanStrategyResult> {
    const startTime = Date.now();
    const candidates = new Map<string, BLEDevice>();
    const advertisements: BLEAdvertisement[] = [];

    const totalTicks = Math.ceil(config.durationMs / config.tickMs);
    let currentTick = 0;

    return new Promise((resolve, reject) => {
      const onAdvertisement = (event: BluetoothAdvertisingEvent) => {
        const device = event.device;
        const uuids = Array.isArray(event.uuids) ? event.uuids.map(u => u.toLowerCase()) : [];

        const bleDevice: BLEDevice = {
          id: device.id,
          name: device.name,
          uuids: uuids as UUID[],
          rssi: typeof event.rssi === 'number' ? event.rssi : -999,
          manufacturerData: event.manufacturerData ? new Map(event.manufacturerData) : undefined,
          serviceData: event.serviceData ? new Map(event.serviceData) : undefined
        };

        candidates.set(device.id, bleDevice);
        advertisements.push({
          device: bleDevice,
          rssi: bleDevice.rssi,
          uuids: bleDevice.uuids,
          manufacturerData: bleDevice.manufacturerData,
          serviceData: bleDevice.serviceData,
          timestamp: Date.now()
        });

        onProgress?.({
          progress: 20 + (candidates.size / Math.max(1, totalTicks)) * 30,
          message: `Détecté: ${candidates.size} appareil(s)`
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

          onProgress?.({ progress: 20, message: 'Scan BLE actif lancé' });

          const tick = async () => {
            currentTick++;
            const progress = 20 + (currentTick / totalTicks) * 60;

            onProgress?.({
              progress,
              message: `Analyse environnement BLE ${currentTick}/${totalTicks}`
            });

            if (currentTick >= totalTicks) {
              cleanup();
              resolve({
                method: 'le-scan',
                devices: Array.from(candidates.values()),
                durationMs: Date.now() - startTime,
                advertisements
              });
              return;
            }

            await new Promise(r => setTimeout(r, config.tickMs));
            await tick();
          };

          await tick();
        } catch (error) {
          cleanup();
          reject(error);
        }
      })();

      function cleanup() {
        scan?.stop();
        navigator.bluetooth.removeEventListener('advertisementreceived', onAdvertisement);
      }
    });
  }
}

// ============================================================================
// Stratégie 2: Chooser Système (requestDevice) - Fallback universel
// ============================================================================

export class ChooserScanStrategy implements ScanStrategy {
  readonly name = 'chooser-only' as const;

  isSupported(): boolean {
    return 'bluetooth' in navigator && 'requestDevice' in navigator.bluetooth;
  }

  async execute(
    config: ScanConfig,
    onProgress?: (update: { progress: number; message: string }) => void
  ): Promise<ScanStrategyResult> {
    const startTime = Date.now();

    onProgress?.({ progress: 50, message: 'Ouverture du sélecteur système...' });

    try {
      // Build filters from config
      const filters = this.buildFilters(config);
      const optionalServices = config.optionalServices.map(s =>
        typeof s === 'number' ? `0000${s.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb` : s
      );

      const device = await navigator.bluetooth.requestDevice({
        filters: filters.length > 0 ? filters : undefined,
        optionalServices,
        acceptAllDevices: filters.length === 0
      });

      const bleDevice: BLEDevice = {
        id: device.id,
        name: device.name,
        uuids: Array.from(device.uuids ?? []).map(u => u.toLowerCase()) as UUID[],
        rssi: null
      };

      return {
        method: 'chooser-only',
        devices: [bleDevice],
        durationMs: Date.now() - startTime
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotFoundError') {
        return {
          method: 'chooser-only',
          devices: [],
          durationMs: Date.now() - startTime
        };
      }
      throw error;
    }
  }

  private buildFilters(config: ScanConfig): BluetoothRequestDeviceFilter[] {
    const filters: BluetoothRequestDeviceFilter[] = [];

    // Filtres par nom (prefix)
    for (const hint of config.nameHints) {
      filters.push({ namePrefix: hint });
    }

    // Filtres par service UUID
    for (const uuid of config.optionalServices) {
      const uuidStr = typeof uuid === 'number'
        ? `0000${uuid.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb`
        : uuid;
      filters.push({ services: [uuidStr] });
    }

    // Filtres prédéfinis
    filters.push(...config.predefinedFilters);

    return filters;
  }
}

// ============================================================================
// Stratégie 3: Hybride (LE Scan + Chooser) - Recommandée
// ============================================================================

export class HybridScanStrategy implements ScanStrategy {
  readonly name = 'hybrid' as const;
  private leScan = new LEScanStrategy();
  private chooser = new ChooserScanStrategy();

  isSupported(): boolean {
    return this.leScan.isSupported() && this.chooser.isSupported();
  }

  async execute(
    config: ScanConfig,
    onProgress?: (update: { progress: number; message: string }) => void
  ): Promise<ScanStrategyResult> {
    // 1. Tentative LE Scan
    if (config.useLEScan && this.leScan.isSupported()) {
      try {
        onProgress?.({ progress: 5, message: 'Démarrage scan LE...' });
        const result = await this.leScan.execute(config, onProgress);

        if (result.devices.length > 0) {
          // Devices trouvés, on les passe au chooser pour sélection utilisateur
          onProgress?.({ progress: 80, message: `${result.devices.length} appareil(s) détecté(s), ouverture sélecteur...` });
          return result;
        }

        onProgress?.({ progress: 50, message: 'Aucun appareil en scan LE, fallback sélecteur...' });
      } catch (error) {
        onProgress?.({ progress: 50, message: 'Scan LE indisponible, fallback sélecteur...' });
      }
    }

    // 2. Fallback chooser
    return this.chooser.execute(config, onProgress);
  }
}

// ============================================================================
// Factory & Registry
// ============================================================================

/** Registry des stratégies disponibles */
export const SCAN_STRATEGIES: Record<ScanMethod, ScanStrategy> = {
  'le-scan': new LEScanStrategy(),
  'chooser-only': new ChooserScanStrategy(),
  'hybrid': new HybridScanStrategy()
};

/** Obtient la meilleure stratégie disponible */
export function getBestScanStrategy(preferred: ScanMethod = 'hybrid'): ScanStrategy {
  const strategy = SCAN_STRATEGIES[preferred];
  if (strategy?.isSupported()) return strategy;

  // Fallback cascade
  for (const method of ['hybrid', 'le-scan', 'chooser-only'] as ScanMethod[]) {
    const s = SCAN_STRATEGIES[method];
    if (s?.isSupported()) return s;
  }

  throw new Error('No supported scan strategy available');
}

/** Exécute un scan avec la stratégie optimale */
export async function executeScan(
  config: Partial<ScanConfig> = {},
  onProgress?: (update: { progress: number; message: string }) => void
): Promise<ScanStrategyResult> {
  const mergedConfig = { ...DEFAULT_SCAN_CONFIG, ...config };
  const strategy = getBestScanStrategy(mergedConfig.useLEScan ? 'hybrid' : 'chooser-only');
  return strategy.execute(mergedConfig, onProgress);
}