/**
 * Filtre Signal IMU - Pipeline complet TypeScript
 * - Madgwick AHRS (quaternion interne, 360° sans gimbal lock)
 * - Détection immobilité (stationnaire vs mouvement)
 * - Filtrage EMA adaptatif accéléromètre/gyroscope
 * - Deadband continu à l'arrêt
 * - Auto-correction biais gyroscope
 * - Tarage/Calibration (quaternion référence utilisateur)
 */

import type {
  FilteredIMUData,
  IMUFilterConfig,
  Quaternion,
  ParsedIMUMeasurement,
  IMUSourceType,
  IMUFormat
} from '../../../shared/types/imu';
import {
  quatNormalize,
  quatMultiply,
  quatConjugate,
  quatSlerp,
  quatFromAccelVector,
  quatToEuler,
  quatToCSSMatrix3d,
  parseImuMeasurement,
  type RawBLEMeasurement
} from './parse-imu-measurement';
import { DEFAULT_IMU_FILTER_CONFIG, type IMUFilterConfig as ConfigType } from '../config/ble-constants';

// ============================================================================
// Madgwick AHRS Filter (Internal)
// ============================================================================

interface MadgwickFilter {
  update(gx: number, gy: number, gz: number, ax: number, ay: number, az: number, dt: number): void;
  updateAccelOnly(ax: number, ay: number, az: number): void;
  getQuaternion(): Quaternion;
  setQuaternion(q: Quaternion): void;
  reset(): void;
  setBeta(beta: number): void;
}

function createMadgwickFilter(betaParam = 0.04): MadgwickFilter {
  let beta = betaParam;
  let q0 = 1, q1 = 0, q2 = 0, q3 = 0;

  function update(gx: number, gy: number, gz: number, ax: number, ay: number, az: number, dt: number): void {
    let recipNorm: number;
    let s0, s1, s2, s3;
    let qDot1, qDot2, qDot3, qDot4;
    let _2q0, _2q1, _2q2, _2q3, _4q0, _4q1, _4q2, _8q1, _8q2, q0q0, q1q1, q2q2, q3q3;

    qDot1 = 0.5 * (-q1 * gx - q2 * gy - q3 * gz);
    qDot2 = 0.5 * (q0 * gx + q2 * gz - q3 * gy);
    qDot3 = 0.5 * (q0 * gy - q1 * gz + q3 * gx);
    qDot4 = 0.5 * (q0 * gz + q1 * gy - q2 * gx);

    const aNorm = Math.hypot(ax, ay, az);
    if (aNorm > 0.01) {
      recipNorm = 1.0 / aNorm;
      ax *= recipNorm;
      ay *= recipNorm;
      az *= recipNorm;

      _2q0 = 2.0 * q0; _2q1 = 2.0 * q1; _2q2 = 2.0 * q2; _2q3 = 2.0 * q3;
      _4q0 = 4.0 * q0; _4q1 = 4.0 * q1; _4q2 = 4.0 * q2;
      _8q1 = 8.0 * q1; _8q2 = 8.0 * q2;
      q0q0 = q0 * q0; q1q1 = q1 * q1; q2q2 = q2 * q2; q3q3 = q3 * q3;

      s0 = _4q0 * q2q2 + _2q2 * ax + _4q0 * q1q1 - _2q1 * ay;
      s1 = _4q1 * q3q3 - _2q3 * ax + 4.0 * q0q0 * q1 - _2q0 * ay - _4q1 + _8q1 * q1q1 + _8q1 * q2q2 + _4q1 * az;
      s2 = 4.0 * q0q0 * q2 + _2q0 * ax + _4q2 * q3q3 - _2q3 * ay - _4q2 + _8q2 * q1q1 + _8q2 * q2q2 + _4q2 * az;
      s3 = 4.0 * q1q1 * q3 - _2q1 * ax + 4.0 * q2q2 * q3 - _2q2 * ay;
      recipNorm = 1.0 / (Math.hypot(s0, s1, s2, s3) || 1.0);
      s0 *= recipNorm; s1 *= recipNorm; s2 *= recipNorm; s3 *= recipNorm;

      qDot1 -= beta * s0;
      qDot2 -= beta * s1;
      qDot3 -= beta * s2;
      qDot4 -= beta * s3;
    }

    q0 += qDot1 * dt;
    q1 += qDot2 * dt;
    q2 += qDot3 * dt;
    q3 += qDot4 * dt;

    recipNorm = 1.0 / (Math.hypot(q0, q1, q2, q3) || 1.0);
    q0 *= recipNorm; q1 *= recipNorm; q2 *= recipNorm; q3 *= recipNorm;
  }

  function updateAccelOnly(ax: number, ay: number, az: number): void {
    const qTarget = quatFromAccelVector(ax, ay, az);
    const current = { w: q0, x: q1, y: q2, z: q3 };
    const blended = quatSlerp(current, qTarget, 0.06);
    q0 = blended.w; q1 = blended.x; q2 = blended.y; q3 = blended.z;
  }

  function getQuaternion(): Quaternion {
    return { w: q0, x: q1, y: q2, z: q3 };
  }

  function setQuaternion(q: Quaternion): void {
    q0 = q.w; q1 = q.x; q2 = q.y; q3 = q.z;
  }

  function reset(): void {
    q0 = 1; q1 = 0; q2 = 0; q3 = 0;
  }

  function setBeta(b: number): void {
    beta = b;
  }

  return { update, updateAccelOnly, getQuaternion, setQuaternion, reset, setBeta };
}

// ============================================================================
// Deadband Continu
// ============================================================================

function applyContinuousDeadband(currentStable: number, target: number, deadband: number): number {
  const diff = target - currentStable;
  const absDiff = Math.abs(diff);
  if (absDiff > deadband) {
    return currentStable + Math.sign(diff) * (absDiff - deadband);
  }
  return currentStable;
}

// ============================================================================
// Fusion Multi-Caractéristiques
// ============================================================================

interface CharacteristicMemoryEntry {
  isGyroOnly: boolean;
  isAccelOnly: boolean;
  timestamp: number;
  data: ParsedIMUMeasurement;
}

// ============================================================================
// Filtre Principal
// ============================================================================

export interface IMUSignalFilter {
  process(rawInput: RawBLEMeasurement | ParsedIMUMeasurement): FilteredIMUData | null;
  reset(): void;
  tare(): void;
  resetTare(): void;
  isCalibrated(): boolean;
  getTareQuat(): Quaternion | null;
  isStationary(): boolean;
}

export function createImuSignalFilter(customConfig: Partial<ConfigType> = {}): IMUSignalFilter {
  const config: ConfigType = { ...DEFAULT_IMU_FILTER_CONFIG, ...customConfig };

  let isInitialized = false;
  let lastTimestamp = 0;
  let stillnessDurationMs = 0;
  let isStationary = true;

  // Madgwick filter
  const madgwick = createMadgwickFilter(config.madgwickBeta);

  // Tare quaternion
  let tareQuat: Quaternion | null = null;
  let isTareActive = false;

  // États filtrés
  let filteredAx = 0, filteredAy = 0, filteredAz = 1;
  let filteredGx = 0, filteredGy = 0, filteredGz = 0;

  // États stables (après deadband)
  let stableAx = 0, stableAy = 0, stableAz = 1;
  let stableGx = 0, stableGy = 0, stableGz = 0;

  // Angles stables
  let stableRoll = 0, stablePitch = 0, stableYaw = 0;

  // Biais gyroscope
  let gyroBiasX = 0, gyroBiasY = 0, gyroBiasZ = 0;

  // Mémoire multi-caractéristiques
  const characteristicsMemory = new Map<string, CharacteristicMemoryEntry>();

  function reset(): void {
    isInitialized = false;
    lastTimestamp = 0;
    stillnessDurationMs = 0;
    isStationary = true;

    madgwick.reset();
    tareQuat = null;
    isTareActive = false;

    filteredAx = 0; filteredAy = 0; filteredAz = 1;
    filteredGx = 0; filteredGy = 0; filteredGz = 0;

    stableAx = 0; stableAy = 0; stableAz = 1;
    stableGx = 0; stableGy = 0; stableGz = 0;

    stableRoll = 0; stablePitch = 0; stableYaw = 0;

    gyroBiasX = 0; gyroBiasY = 0; gyroBiasZ = 0;

    characteristicsMemory.clear();
  }

  function tare(): void {
    const q = madgwick.getQuaternion();
    tareQuat = quatConjugate(q);
    isTareActive = true;
  }

  function resetTare(): void {
    tareQuat = null;
    isTareActive = false;
  }

  function process(rawInput: RawBLEMeasurement | ParsedIMUMeasurement): FilteredIMUData | null {
    if (!rawInput) return null;

    // Décoder si paquet BLE brut
    const parsed: ParsedIMUMeasurement = 'bytes' in rawInput
      ? parseImuMeasurement(rawInput as RawBLEMeasurement)
      : rawInput;

    const timestamp = parsed.timestamp || Date.now();
    const dt = lastTimestamp > 0
      ? Math.max(0.001, Math.min(0.2, (timestamp - lastTimestamp) / 1000))
      : 0.02;
    lastTimestamp = timestamp;

    let rawAx = parsed.ax;
    let rawAy = parsed.ay;
    let rawAz = parsed.az;
    let rawGx = parsed.gx;
    let rawGy = parsed.gy;
    let rawGz = parsed.gz;

    // Fusion multi-caractéristiques BLE
    if (parsed.uuid) {
      const isGyroOnly = (parsed.format === 'float32x3' || parsed.format === 'int16x3') && parsed.rawGx === 0;
      const isAccelOnly = (parsed.format === 'float32x3' || parsed.format === 'int16x3') && parsed.rawGx === 0;

      characteristicsMemory.set(parsed.uuid, { isGyroOnly, isAccelOnly, timestamp, data: parsed });

      characteristicsMemory.forEach((entry, otherUuid) => {
        if (otherUuid !== parsed.uuid && timestamp - entry.timestamp < 500) {
          if (isAccelOnly && entry.isGyroOnly) {
            rawGx = entry.data.gx; rawGy = entry.data.gy; rawGz = entry.data.gz;
          } else if (isGyroOnly && entry.isAccelOnly) {
            rawAx = entry.data.ax; rawAy = entry.data.ay; rawAz = entry.data.az;
          }
        }
      });
    }

    const hasGyro = Math.abs(rawGx) > 0.001 || Math.abs(rawGy) > 0.001 || Math.abs(rawGz) > 0.001;

    // Si paquet fournit déjà quaternion (capteur DMP/fusion embarquée)
    if (parsed.isQuaternion && parsed.quaternion) {
      madgwick.setQuaternion(parsed.quaternion);
    }

    // Initialisation
    if (!isInitialized) {
      filteredAx = rawAx; filteredAy = rawAy; filteredAz = rawAz;
      filteredGx = rawGx; filteredGy = rawGy; filteredGz = rawGz;
      stableAx = rawAx; stableAy = rawAy; stableAz = rawAz;
      stableGx = rawGx; stableGy = rawGy; stableGz = rawGz;

      if (!parsed.isQuaternion) {
        const q0 = quatFromAccelVector(rawAx, rawAy, rawAz);
        madgwick.setQuaternion(q0);
      }

      const euler = quatToEuler(madgwick.getQuaternion());
      stableRoll = euler.roll;
      stablePitch = euler.pitch;
      stableYaw = euler.yaw;

      isInitialized = true;
      isStationary = true;
    }

    // 1. Détection immobilité
    const dAx = rawAx - filteredAx;
    const dAy = rawAy - filteredAy;
    const dAz = rawAz - filteredAz;
    const accelDelta = Math.hypot(dAx, dAy, dAz);

    const unbiasedGx = rawGx - gyroBiasX;
    const unbiasedGy = rawGy - gyroBiasY;
    const unbiasedGz = rawGz - gyroBiasZ;
    const gyroMag = Math.hypot(unbiasedGx, unbiasedGy, unbiasedGz);

    const isSampleCalm = accelDelta < config.restAccelDeltaThreshold
      && (!hasGyro || gyroMag < config.restGyroThreshold);

    if (isSampleCalm) {
      stillnessDurationMs += dt * 1000;
      if (stillnessDurationMs >= config.restHoldDurationMs) {
        isStationary = true;
        if (hasGyro) {
          gyroBiasX += (rawGx - gyroBiasX) * 0.02;
          gyroBiasY += (rawGy - gyroBiasY) * 0.02;
          gyroBiasZ += (rawGz - gyroBiasZ) * 0.02;
        }
      }
    } else {
      stillnessDurationMs = 0;
      isStationary = false;
    }

    // 2. EMA adaptatif sur accéléromètre
    const alphaAccel = isStationary ? config.alphaRestAccel : config.alphaMotionAccel;
    filteredAx = alphaAccel * filteredAx + (1 - alphaAccel) * rawAx;
    filteredAy = alphaAccel * filteredAy + (1 - alphaAccel) * rawAy;
    filteredAz = alphaAccel * filteredAz + (1 - alphaAccel) * rawAz;

    const alphaGyro = isStationary ? config.alphaRestGyro : config.alphaMotionGyro;
    filteredGx = alphaGyro * filteredGx + (1 - alphaGyro) * unbiasedGx;
    filteredGy = alphaGyro * filteredGy + (1 - alphaGyro) * unbiasedGy;
    filteredGz = alphaGyro * filteredGz + (1 - alphaGyro) * unbiasedGz;

    // 3. Mise à jour Madgwick AHRS
    if (!parsed.isQuaternion) {
      // Ajuster beta: fort au repos, faible en mouvement
      const beta = isStationary ? 0.08 : 0.01;
      madgwick.setBeta(beta);

      if (hasGyro) {
        const DEG_TO_RAD = Math.PI / 180;
        madgwick.update(
          filteredGx * DEG_TO_RAD,
          filteredGy * DEG_TO_RAD,
          filteredGz * DEG_TO_RAD,
          filteredAx, filteredAy, filteredAz,
          dt
        );
      } else {
        madgwick.updateAccelOnly(filteredAx, filteredAy, filteredAz);
      }
    }

    // 4. Quaternion résultant
    let resultQuat = madgwick.getQuaternion();

    // 5. Application tarage
    let displayQuat = resultQuat;
    if (isTareActive && tareQuat) {
      displayQuat = quatNormalize(quatMultiply(tareQuat, resultQuat));
    }

    // 6. Euler depuis quaternion d'affichage
    const euler = quatToEuler(displayQuat);

    // 7. Deadband continu sur angles (uniquement à l'arrêt)
    const angleDeadband = isStationary ? config.deadbandRestAngleDeg : 0;
    if (angleDeadband > 0) {
      stableRoll = applyContinuousDeadband(stableRoll, euler.roll, angleDeadband);
      stablePitch = applyContinuousDeadband(stablePitch, euler.pitch, angleDeadband);
      stableYaw = applyContinuousDeadband(stableYaw, euler.yaw, angleDeadband);
    } else {
      stableRoll = euler.roll;
      stablePitch = euler.pitch;
      stableYaw = euler.yaw;
    }

    // 8. Deadband sur accéléromètre
    const accelDeadband = isStationary ? config.deadbandAccelG : 0.001;
    stableAx = applyContinuousDeadband(stableAx, filteredAx, accelDeadband);
    stableAy = applyContinuousDeadband(stableAy, filteredAy, accelDeadband);
    stableAz = applyContinuousDeadband(stableAz, filteredAz, accelDeadband);

    const gyroDeadband = isStationary ? 0.3 : 0.05;
    stableGx = applyContinuousDeadband(stableGx, filteredGx, gyroDeadband);
    stableGy = applyContinuousDeadband(stableGy, filteredGy, gyroDeadband);
    stableGz = applyContinuousDeadband(stableGz, filteredGz, gyroDeadband);

    return {
      sourceType: parsed.sourceType,
      uuid: parsed.uuid,
      timestamp,
      format: parsed.format,
      ax: stableAx,
      ay: stableAy,
      az: stableAz,
      gx: stableGx,
      gy: stableGy,
      gz: stableGz,
      roll: stableRoll,
      pitch: stablePitch,
      yaw: stableYaw,
      quaternion: displayQuat,
      matrix3d: quatToCSSMatrix3d(displayQuat),
      isQuaternion: true,
      rawAx,
      rawAy,
      rawAz,
      rawGx,
      rawGy,
      rawGz,
      rawRoll: parsed.rawRoll || euler.roll,
      rawPitch: parsed.rawPitch || euler.pitch,
      norm: Math.hypot(stableAx, stableAy, stableAz),
      isStationary,
      isTareActive
    };
  }

  return {
    process,
    reset,
    tare,
    resetTare,
    isCalibrated: () => isTareActive,
    getTareQuat: () => tareQuat,
    isStationary: () => isStationary
  };
}