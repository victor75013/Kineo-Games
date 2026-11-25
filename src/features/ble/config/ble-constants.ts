/**
 * Constantes BLE Centralisées
 * Source unique de vérité pour UUIDs, timeouts, seuils
 */

import { createUUID, createUUID16, type UUID, type UUID16, type ScanConfig, type ConnectionConfig } from '../../../shared/types/ble';
import type { IMUFilterConfig } from '../../../shared/types/imu';
import type { ReconnectionPolicy } from '../../../shared/types/connection';

// ============================================================================
// UUIDs Services & Caractéristiques
// ============================================================================

/** Service IMU cible (custom UUID) */
export const IMU_SERVICE_UUID: UUID = createUUID('19b10000-e8f2-537e-4f6c-d104768a1214');

/** Caractéristiques IMU attendues (selon firmware) */
export const IMU_CHARACTERISTIC_UUIDS = {
  /** Données 6 axes (accel + gyro) - Float32x6 ou Int16x6 */
  data6Axis: createUUID('19b10001-e8f2-537e-4f6c-d104768a1214'),
  /** Quaternion fusionné - Float32x4 */
  quaternion: createUUID('19b10002-e8f2-537e-4f6c-d104768a1214'),
  /** Données accéléromètre seul - Float32x3 ou Int16x3 */
  accelOnly: createUUID('19b10003-e8f2-537e-4f6c-d104768a1214'),
  /** Données gyroscope seul - Float32x3 ou Int16x3 */
  gyroOnly: createUUID('19b10004-e8f2-537e-4f6c-d104768a1214'),
  /** Configuration/Contrôle (write) */
  control: createUUID('19b10005-e8f2-537e-4f6c-d104768a1214'),
  /** Firmware version (read) */
  firmware: createUUID('19b10006-e8f2-537e-4f6c-d104768a1214'),
  /** Calibration data (read/write) */
  calibration: createUUID('19b10007-e8f2-537e-4f6c-d104768a1214')
} as const;

/** Services standards Bluetooth SIG (optionnels) */
export const OPTIONAL_STANDARD_SERVICES: readonly UUID16[] = [
  createUUID16(0x1800), // Generic Access
  createUUID16(0x1801), // Generic Attribute
  createUUID16(0x180a), // Device Information
  createUUID16(0x180f), // Battery Service
  createUUID16(0x1812), // Human Interface Device
  createUUID16(0x1816), // Cycling Speed and Cadence
  createUUID16(0x1820), // Weight Scale
  createUUID16(0x1843)  // Body Composition
] as const;

// ============================================================================
// Détection Appareil
// ============================================================================

/** Hints de nom pour détection automatique IMU */
export const IMU_NAME_HINTS = [
  'imu', 'motion', 'sensor', 'gyro', 'accel',
  'mpu', 'bno', 'lsm', 'icm', 'ism',
  'meta', 'kineo', 'kinetic'
] as const;

/** Prefixes de nom manufacturier connus */
export const IMU_MANUFACTURER_PREFIXES = [
  'MPU', 'BNO', 'LSM', 'ICM', 'ISM',
  'BMI', 'FXOS', 'FXAS', 'IIS', 'KXT'
] as const;

// ============================================================================
// Configuration Scan (Défauts)
// ============================================================================

export const DEFAULT_SCAN_CONFIG: ScanConfig = {
  durationMs: 6000,
  tickMs: 300,
  useLEScan: true,
  fallbackToChooser: true,
  nameHints: IMU_NAME_HINTS,
  optionalServices: [
    ...OPTIONAL_STANDARD_SERVICES.map(v => `0000${v.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb` as UUID),
    IMU_SERVICE_UUID
  ],
  predefinedFilters: []
};

// ============================================================================
// Configuration Connexion (Défauts)
// ============================================================================

export const DEFAULT_CONNECTION_CONFIG: ConnectionConfig = {
  timeoutMs: 15000,
  mtu: 247,
  targetServiceUUID: IMU_SERVICE_UUID,
  enableNotificationsByDefault: true,
  readInitialValues: true
};

// ============================================================================
// Configuration Filtre IMU (Défauts)
// ============================================================================

export const DEFAULT_IMU_FILTER_CONFIG: IMUFilterConfig = {
  // Échelles
  accelInt16Scale: 16384,    // ±2g
  gyroInt16Scale: 131,       // ±250 deg/s
  gravityMps2: 9.80665,

  // Immobilité
  restAccelDeltaThreshold: 0.065,
  restGyroThreshold: 3.5,
  restHoldDurationMs: 180,

  // EMA
  alphaRestAccel: 0.92,
  alphaMotionAccel: 0.35,
  alphaRestGyro: 0.92,
  alphaMotionGyro: 0.35,

  // Madgwick
  madgwickBeta: 0.04,

  // Deadband
  deadbandRestAngleDeg: 0.25,
  deadbandMotionAngleDeg: 0.0,
  deadbandAccelG: 0.008,

  // Historique
  maxGraphPoints: 90,
  maxHistoryPoints: 100
};

// ============================================================================
// Configuration Reconnexion (Défauts)
// ============================================================================

export const DEFAULT_RECONNECTION_POLICY: ReconnectionPolicy = {
  enabled: true,
  maxAttempts: 5,
  baseDelayMs: 1000,
  maxDelayMs: 30000,
  backoffMultiplier: 2,
  jitterFactor: 0.2,
  recoverableCodes: [
    'GATT_DISCONNECTED',
    'CONNECTION_FAILED',
    'CONNECTION_TIMEOUT',
    'SERVICE_DISCOVERY_FAILED',
    'CHARACTERISTIC_CONFIG_FAILED',
    'NOTIFICATION_START_FAILED'
  ],
  shouldReconnect: (error, attempt, context) => {
    // Par défaut, retry si erreur récupérable et pas trop de tentatives
    return attempt < 5;
  }
};

// ============================================================================
// Timeouts & Limites
// ============================================================================

export const BLE_TIMEOUTS = {
  /** Max temps attente requestDevice() */
  deviceSelectionMs: 30000,
  /** Max temps attente gatt.connect() */
  gattConnectMs: 15000,
  /** Max temps attente getPrimaryService() */
  serviceDiscoveryMs: 5000,
  /** Max temps attente getCharacteristics() */
  characteristicsDiscoveryMs: 5000,
  /** Max temps attente startNotifications() */
  notificationStartMs: 3000,
  /** Max temps attente readValue() */
  readValueMs: 2000,
  /** Intervalle health check */
  healthCheckIntervalMs: 5000,
  /** Seuil RSSI warning (dBm) */
  rssiWarningThreshold: -80,
  /** Seuil latence warning (ms) */
  latencyWarningMs: 100
} as const;

// ============================================================================
// Limites Physiques (Validation)
// ============================================================================

export const PHYSICAL_LIMITS = {
  /** Accélération max plausible (g) */
  maxAccelG: 50,
  /** Vitesse angulaire max plausible (deg/s) */
  maxGyroDegPerSec: 2000,
  /** Norme quaternion tolérance */
  quaternionNormTolerance: 0.01,
  /** Angle Euler max (degrés) */
  maxEulerDeg: 180
} as const;

// ============================================================================
// Feature Flags (Pour activation progressive)
// ============================================================================

export const BLE_FEATURE_FLAGS = {
  /** Activer LE Scan (requestLEScan) */
  useLEScan: true,
  /** Activer reconnexion automatique */
  autoReconnect: true,
  /** Activer health check périodique */
  healthCheck: true,
  /** Activer queue commandes pendant déconnexion */
  commandQueue: false,
  /** Activer logs debug détaillés */
  debugLogs: false,
  /** Activer mock transport en dev */
  useMockTransport: false,
  /** Activer cache device (persistance) */
  deviceCache: false,
  /** Activer MTU negotiation */
  negotiateMTU: true
} as const;