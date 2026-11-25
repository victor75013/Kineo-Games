/**
 * Utilitaires UUID - Normalisation, comparaison, validation
 * Zéro dépendance, fonctions pures
 */

import type { UUID, UUID16 } from '../types/ble.js';

/** UUID de base Bluetooth SIG */
export const BLUETOOTH_BASE_UUID = '00000000-0000-1000-8000-00805f9b34fb' as UUID;

/** Services standards Bluetooth SIG (16-bit) */
export const STANDARD_SERVICES = {
  genericAccess: 0x1800 as UUID16,
  genericAttribute: 0x1801 as UUID16,
  deviceInformation: 0x180a as UUID16,
  batteryService: 0x180f as UUID16,
  humanInterfaceDevice: 0x1812 as UUID16,
  cyclingSpeedCadence: 0x1816 as UUID16,
  heartRate: 0x180d as UUID16,
  runningSpeedCadence: 0x1814 as UUID16,
  // ... ajouter selon besoins
} as const;

/** Normalise un UUID vers format canonique (lowercase, avec tirets) */
export function normalizeUUID(uuid: string): UUID {
  const cleaned = uuid.trim().toLowerCase().replace(/[{}]/g, '');

  // Format court 16-bit (ex: "180f" ou "0x180f")
  if (/^0x?[0-9a-f]{1,4}$/.test(cleaned)) {
    const value = parseInt(cleaned.replace('0x', ''), 16);
    return uuid16ToUUID(value as UUID16);
  }

  // Format 32-bit (ex: "19b10000")
  if (/^[0-9a-f]{8}$/.test(cleaned)) {
    return `${cleaned}-0000-1000-8000-00805f9b34fb` as UUID;
  }

  // Format standard avec tirets
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(cleaned)) {
    return cleaned as UUID;
  }

  // Format sans tirets (32 chars)
  if (/^[0-9a-f]{32}$/.test(cleaned)) {
    return [
      cleaned.slice(0, 8),
      cleaned.slice(8, 12),
      cleaned.slice(12, 16),
      cleaned.slice(16, 20),
      cleaned.slice(20, 32)
    ].join('-') as UUID;
  }

  throw new Error(`Invalid UUID format: ${uuid}`);
}

/** Convertit UUID16 vers UUID 128-bit complet */
export function uuid16ToUUID(uuid16: UUID16 | number): UUID {
  const value = typeof uuid16 === 'number' ? uuid16 : Number(uuid16);
  const hex = value.toString(16).padStart(4, '0');
  return `0000${hex}-0000-1000-8000-00805f9b34fb` as UUID;
}

/** Extrait la valeur 16-bit d'un UUID standard Bluetooth */
export function extractUUID16(uuid: UUID): UUID16 | null {
  const match = uuid.match(/^0000([0-9a-f]{4})-0000-1000-8000-00805f9b34fb$/i);
  if (match) {
    return parseInt(match[1], 16) as UUID16;
  }
  return null;
}

/** Vérifie si deux UUIDs sont égaux (insensible au format) */
export function uuidsEqual(a: string, b: string): boolean {
  try {
    return normalizeUUID(a) === normalizeUUID(b);
  } catch {
    return false;
  }
}

/** Vérifie si un UUID correspond à un service standard 16-bit */
export function isStandardService(uuid: UUID, uuid16: UUID16): boolean {
  return uuidsEqual(uuid, uuid16ToUUID(uuid16));
}

/** Vérifie si un UUID commence par un préfixe donné */
export function uuidStartsWith(uuid: UUID, prefix: string): boolean {
  return normalizeUUID(uuid).startsWith(normalizeUUID(prefix).replace(/-/g, '').slice(0, prefix.length));
}

/** Génère un UUID v4 aléatoire (pour IDs temporaires) */
export function generateUUID(): UUID {
  // RFC 4122 v4
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant RFC4122

  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32)
  ].join('-') as UUID;
}

/** Compare deux UUIDs pour tri (ordre lexicographique normalisé) */
export function compareUUIDs(a: string, b: string): number {
  return normalizeUUID(a).localeCompare(normalizeUUID(b));
}

/** Filtre un tableau d'UUIDs pour ne garder que les uniques */
export function uniqueUUIDs(uuids: readonly string[]): UUID[] {
  const seen = new Set<string>();
  const result: UUID[] = [];
  for (const uuid of uuids) {
    try {
      const norm = normalizeUUID(uuid);
      if (!seen.has(norm)) {
        seen.add(norm);
        result.push(norm);
      }
    } catch {
      // Ignore invalides
    }
  }
  return result;
}

/** Crée un Set d'UUIDs normalisés pour lookup O(1) */
export function createUUIDSet(uuids: readonly (string | UUID16)[]): Set<UUID> {
  const set = new Set<UUID>();
  for (const uuid of uuids) {
    try {
      const norm = typeof uuid === 'number' ? uuid16ToUUID(uuid) : normalizeUUID(uuid);
      set.add(norm);
    } catch {
      // Ignore invalides
    }
  }
  return set;
}

/** Vérifie si un UUID est dans un Set (normalisé) */
export function uuidInSet(uuid: string, set: Set<UUID>): boolean {
  try {
    return set.has(normalizeUUID(uuid));
  } catch {
    return false;
  }
}