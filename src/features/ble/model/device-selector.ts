/**
 * Sélecteur de Device Intelligent
 * Scoring multi-critères, filtres, détection IMU
 */

import type { BLEDevice, UUID } from '../../../shared/types/ble';
import type { ScoredDevice, DeviceScoringCriteria, IDeviceSelector } from '../../../shared/types/connection';
import { IMU_NAME_HINTS, IMU_MANUFACTURER_PREFIXES, IMU_SERVICE_UUID } from '../config/ble-constants';
import { uuidInSet, createUUIDSet } from '../../../shared/utils/uuid';

// ============================================================================
// Critères de Scoring par Défaut
// ============================================================================

export const DEFAULT_SCORING_CRITERIA: DeviceScoringCriteria = {
  nameMatchWeight: 40,
  rssiWeight: 30,
  serviceMatchWeight: 25,
  manufacturerDataWeight: 5
};

// ============================================================================
// Device Selector Implementation
// ============================================================================

export class DeviceSelector implements IDeviceSelector {
  private criteria: DeviceScoringCriteria;
  private knownIMUServices: Set<UUID>;

  constructor(criteria: Partial<DeviceScoringCriteria> = {}) {
    this.criteria = { ...DEFAULT_SCORING_CRITERIA, ...criteria };
    this.knownIMUServices = createUUIDSet([IMU_SERVICE_UUID]);
  }

  /** Met à jour les critères de scoring */
  setCriteria(criteria: Partial<DeviceScoringCriteria>): void {
    this.criteria = { ...this.criteria, ...criteria };
  }

  /** Sélectionne le meilleur device */
  selectBest(devices: readonly BLEDevice[], criteria?: Partial<DeviceScoringCriteria>): ScoredDevice | null {
    if (devices.length === 0) return null;

    const effectiveCriteria = criteria ? { ...this.criteria, ...criteria } : this.criteria;
    const scored = this.scoreDevices(devices, effectiveCriteria);
    return scored[0] ?? null;
  }

  /** Filtre les candidats par hints */
  filterCandidates(devices: readonly BLEDevice[], hints: readonly string[] = IMU_NAME_HINTS): readonly BLEDevice[] {
    return devices.filter(device => this.matchesHints(device, hints));
  }

  /** Trie par score décroissant */
  sortByScore(devices: readonly ScoredDevice[]): readonly ScoredDevice[] {
    return [...devices].sort((a, b) => b.score - a.score);
  }

  /** Score un tableau de devices */
  scoreDevices(devices: readonly BLEDevice[], criteria?: DeviceScoringCriteria): ScoredDevice[] {
    const effectiveCriteria = criteria ?? this.criteria;

    return devices.map(device => {
      const nameMatch = this.checkNameMatch(device);
      const rssiQuality = this.assessRSSIQuality(device.rssi);
      const serviceMatch = this.checkServiceMatch(device);
      const hasManufacturerData = this.hasManufacturerData(device);

      // Calcul score pondéré
      let score = 0;
      if (nameMatch) score += effectiveCriteria.nameMatchWeight;
      score += this.rssiQualityToScore(rssiQuality) * effectiveCriteria.rssiWeight / 100;
      if (serviceMatch) score += effectiveCriteria.serviceMatchWeight;
      if (hasManufacturerData) score += effectiveCriteria.manufacturerDataWeight;

      return {
        ...device,
        score,
        matchedCriteria: {
          nameMatch,
          rssiQuality,
          serviceMatch,
          hasManufacturerData
        }
      };
    }).sort((a, b) => b.score - a.score);
  }

  // ============================================================================
  // Private - Critères Individuels
  // ============================================================================

  private checkNameMatch(device: BLEDevice): boolean {
    if (!device.name) return false;
    const lowerName = device.name.toLowerCase();

    // Match exact sur hints IMU
    if (IMU_NAME_HINTS.some(h => lowerName.includes(h))) return true;

    // Match prefixe manufacturier
    if (IMU_MANUFACTURER_PREFIXES.some(p => lowerName.startsWith(p.toLowerCase()))) return true;

    return false;
  }

  private assessRSSIQuality(rssi: number | null): 'excellent' | 'good' | 'fair' | 'poor' {
    if (rssi === null) return 'poor';
    if (rssi >= -50) return 'excellent';
    if (rssi >= -70) return 'good';
    if (rssi >= -85) return 'fair';
    return 'poor';
  }

  private rssiQualityToScore(quality: 'excellent' | 'good' | 'fair' | 'poor'): number {
    switch (quality) {
      case 'excellent': return 100;
      case 'good': return 75;
      case 'fair': return 40;
      case 'poor': return 10;
    }
  }

  private checkServiceMatch(device: BLEDevice): boolean {
    if (!device.uuids || device.uuids.length === 0) return false;

    const uuidSet = createUUIDSet(device.uuids);
    return uuidInSet(IMU_SERVICE_UUID, uuidSet);
  }

  private hasManufacturerData(device: BLEDevice): boolean {
    return device.manufacturerData !== undefined && device.manufacturerData.size > 0;
  }

  private matchesHints(device: BLEDevice, hints: readonly string[]): boolean {
    if (!device.name) return false;
    const lowerName = device.name.toLowerCase();
    return hints.some(h => lowerName.includes(h.toLowerCase()));
  }
}

// ============================================================================
// Fonctions Utilitaires
// ============================================================================

/** Groupe les devices par qualité de signal */
export function groupBySignalQuality(devices: readonly BLEDevice[]): Record<string, BLEDevice[]> {
  const groups = { excellent: [] as BLEDevice[], good: [] as BLEDevice[], fair: [] as BLEDevice[], poor: [] as BLEDevice[] };

  for (const device of devices) {
    const quality = assessRSSIQuality(device.rssi);
    groups[quality].push(device);
  }

  return groups;
}

/** Évalue la qualité RSSI */
function assessRSSIQuality(rssi: number | null): 'excellent' | 'good' | 'fair' | 'poor' {
  if (rssi === null) return 'poor';
  if (rssi >= -50) return 'excellent';
  if (rssi >= -70) return 'good';
  if (rssi >= -85) return 'fair';
  return 'poor';
}

/** Génère un rapport de scoring lisible */
export function generateSelectionReport(devices: readonly BLEDevice[]): string {
  const selector = new DeviceSelector();
  const scored = selector.scoreDevices(devices);

  const lines = ['=== Device Selection Report ===', ''];
  for (const d of scored) {
    lines.push(
      `${d.score.toFixed(1).padStart(6)} | ${(d.rssi ?? 'N/A').toString().padStart(4)} dBm | ${d.name ?? 'Unknown'}`,
      `         Name: ${d.matchedCriteria.nameMatch ? '✓' : '✗'} | RSSI: ${d.matchedCriteria.rssiQuality} | Service: ${d.matchedCriteria.serviceMatch ? '✓' : '✗'} | MfrData: ${d.matchedCriteria.hasManufacturerData ? '✓' : '✗'}`
    );
  }
  lines.push('', `Best: ${scored[0]?.name ?? 'None'} (score: ${scored[0]?.score.toFixed(1) ?? 'N/A'})`);

  return lines.join('\n');
}

// ============================================================================
// Factory
// ============================================================================

export function createDeviceSelector(criteria?: Partial<DeviceScoringCriteria>): IDeviceSelector {
  return new DeviceSelector(criteria);
}