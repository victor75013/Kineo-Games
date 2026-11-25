/**
 * Types IMU - Données capteur traitées et brutes
 * Séparés des types BLE pour découplage transport/logique métier
 */

import type { UUID } from './ble.js';

// ============================================================================
// Données Brutes (sortie parseur)
// ============================================================================

/** Format de paquet détecté */
export type IMUFormat =
  | 'ascii-3axis'
  | 'ascii-6axis'
  | 'float32x6'
  | 'float32x4-quat'
  | 'float32x3'
  | 'int16x6'
  | 'int16x6-be'
  | 'int16x3'
  | 'int16x3-be'
  | 'fallback';

/** Source du paquet */
export type IMUSourceType = 'notification' | 'indication' | 'read' | 'unknown';

/** Mesure IMU parsée (sortie parseImuMeasurement) */
export interface ParsedIMUMeasurement {
  readonly sourceType: IMUSourceType;
  readonly uuid: UUID;
  readonly timestamp: number;
  readonly format: IMUFormat;

  // Accéléromètre (en g, normalisé)
  readonly ax: number;
  readonly ay: number;
  readonly az: number;

  // Gyroscope (en deg/s)
  readonly gx: number;
  readonly gy: number;
  readonly gz: number;

  // Valeurs brutes non filtrées (pour monitoring)
  readonly rawAx: number;
  readonly rawAy: number;
  readonly rawAz: number;
  readonly rawGx: number;
  readonly rawGy: number;
  readonly rawGz: number;

  // Norme accélération
  readonly norm: number;

  // Euler brut (si calculé depuis accel seul)
  readonly rawRoll: number;
  readonly rawPitch: number;
  readonly rawYaw: number;

  // Quaternion (si disponible)
  readonly isQuaternion: boolean;
  readonly quaternion: Quaternion | null;

  // Hex pour debug
  readonly hex: string;
}

/** Quaternion normalisé (w, x, y, z) */
export interface Quaternion {
  readonly w: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

// ============================================================================
// Données Filtrées (sortie filtre signal)
// ============================================================================

/** Mesure IMU complète après filtrage (sortie publique) */
export interface FilteredIMUData {
  // Métadonnées
  readonly sourceType: IMUSourceType;
  readonly uuid: UUID;
  readonly timestamp: number;
  readonly format: IMUFormat;

  // Accéléromètre stabilisé (en g)
  readonly ax: number;
  readonly ay: number;
  readonly az: number;

  // Gyroscope stabilisé (en deg/s)
  readonly gx: number;
  readonly gy: number;
  readonly gz: number;

  // Angles Euler complets (±180°, sans gimbal lock)
  readonly roll: number;
  readonly pitch: number;
  readonly yaw: number;

  // Quaternion complet pour affichage 3D
  readonly quaternion: Quaternion;
  readonly matrix3d: string; // CSS matrix3d column-major

  // Valeurs brutes (pour monitoring/debug)
  readonly rawAx: number;
  readonly rawAy: number;
  readonly rawAz: number;
  readonly rawGx: number;
  readonly rawGy: number;
  readonly rawGz: number;
  readonly rawRoll: number;
  readonly rawPitch: number;
  readonly rawYaw: number;

  // Norme
  readonly norm: number;

  // État
  readonly isStationary: boolean;
  readonly isTareActive: boolean;
}

// ============================================================================
// Configuration Filtre Signal
// ============================================================================

/** Configuration complète du pipeline de filtrage */
export interface IMUFilterConfig {
  // Échelles entiers 16-bit
  readonly accelInt16Scale: number;
  readonly gyroInt16Scale: number;
  readonly gravityMps2: number;

  // Détection immobilité
  readonly restAccelDeltaThreshold: number;
  readonly restGyroThreshold: number;
  readonly restHoldDurationMs: number;

  // EMA (Exponential Moving Average)
  readonly alphaRestAccel: number;
  readonly alphaMotionAccel: number;
  readonly alphaRestGyro: number;
  readonly alphaMotionGyro: number;

  // Madgwick AHRS
  readonly madgwickBeta: number;

  // Deadband / Hystérésis
  readonly deadbandRestAngleDeg: number;
  readonly deadbandMotionAngleDeg: number;
  readonly deadbandAccelG: number;

  // Historique
  readonly maxGraphPoints: number;
  readonly maxHistoryPoints: number;
}

// ============================================================================
// Calibration / Tarage
// ============================================================================

/** État de calibration */
export interface CalibrationState {
  readonly isCalibrated: boolean;
  readonly tareQuaternion: Quaternion | null;
  readonly calibratedAt: number | null;
}

/** Résultat tarage */
export interface TareResult {
  readonly success: boolean;
  readonly quaternion: Quaternion;
  readonly message: string;
}

// ============================================================================
// Historique & Visualisation
// ============================================================================

/** Point d'historique pour graphiques */
export interface IMUHistoryPoint {
  readonly timestamp: number;
  readonly ax: number;
  readonly ay: number;
  readonly az: number;
  readonly gx: number;
  readonly gy: number;
  readonly gz: number;
  readonly roll: number;
  readonly pitch: number;
  readonly yaw: number;
  readonly isStationary: boolean;
}

/** Configuration visualisation */
export interface IMUVisualizationConfig {
  readonly accelRange: [number, number]; // min, max en g
  readonly gyroRange: [number, number];  // min, max en deg/s
  readonly angleRange: [number, number]; // min, max en degrés
  readonly graphPoints: number;
}

// ============================================================================
// Utilitaires Quaternion (types seulement, implémentation dans lib/)
// ============================================================================

/** Opérations quaternion (interface pour injection) */
export interface QuaternionOps {
  normalize(q: Quaternion): Quaternion;
  multiply(a: Quaternion, b: Quaternion): Quaternion;
  conjugate(q: Quaternion): Quaternion;
  slerp(a: Quaternion, b: Quaternion, t: number): Quaternion;
  fromAccelVector(ax: number, ay: number, az: number): Quaternion;
  toEuler(q: Quaternion): { roll: number; pitch: number; yaw: number };
  toCSSMatrix3d(q: Quaternion): string;
}