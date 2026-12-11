/* --------------------------------------------------
   Fichier : src/features/imu/lib/imuSignalFilter.js
   Rôle    : Pipeline de traitement de signal IMU
             - Filtre Madgwick AHRS (quaternion interne, 360° sans gimbal lock)
             - Détection d'immobilité (stationnaire vs en mouvement)
             - Filtrage passe-bas adaptatif sur accéléromètre et gyroscope
             - Suppression du bruit par deadband continu à l'arrêt
             - Auto-correction du biais gyroscope
             - Étalonnage / Tarage (quaternion de référence utilisateur)
   Qui le modifie : Développeur IMU / Signal Processing
-------------------------------------------------- */

import { IMU_CONFIG } from '../config/imuConfig.js';
import { parseImuMeasurement } from './parseImuMeasurement.js';

const RAD_TO_DEG = 180 / Math.PI;
const DEG_TO_RAD = Math.PI / 180;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function applyContinuousDeadband(currentStable, target, deadband) {
  const diff = target - currentStable;
  const absDiff = Math.abs(diff);
  if (absDiff > deadband) {
    return currentStable + Math.sign(diff) * (absDiff - deadband);
  }
  return currentStable;
}

// --- Utilitaires quaternions (pur JS, sans dépendance) ---

function quatNormalize(q) {
  const n = Math.hypot(q.w, q.x, q.y, q.z) || 1;
  return { w: q.w / n, x: q.x / n, y: q.y / n, z: q.z / n };
}

function quatMultiply(a, b) {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w
  };
}

function quatConjugate(q) {
  return { w: q.w, x: -q.x, y: -q.y, z: -q.z };
}

/** Compose a*b*conj(a) pour faire tourner b dans le repère de a */
function quatSlerp(a, b, t) {
  let dot = a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z;
  let bw = b.w, bx = b.x, by = b.y, bz = b.z;
  if (dot < 0) {
    bw = -bw; bx = -bx; by = -by; bz = -bz;
    dot = -dot;
  }
  if (dot > 0.9995) {
    return quatNormalize({ w: a.w + t * (bw - a.w), x: a.x + t * (bx - a.x), y: a.y + t * (by - a.y), z: a.z + t * (bz - a.z) });
  }
  const theta0 = Math.acos(dot);
  const theta = theta0 * t;
  const sinTheta = Math.sin(theta);
  const sinTheta0 = Math.sin(theta0);
  const s0 = Math.cos(theta) - dot * sinTheta / sinTheta0;
  const s1 = sinTheta / sinTheta0;
  return {
    w: s0 * a.w + s1 * bw,
    x: s0 * a.x + s1 * bx,
    y: s0 * a.y + s1 * by,
    z: s0 * a.z + s1 * bz
  };
}

/** Construit le quaternion de rotation minimal depuis la gravité mesurée */
function quatFromAccelVector(ax, ay, az) {
  const norm = Math.hypot(ax, ay, az);
  if (norm < 0.001) return { w: 1, x: 0, y: 0, z: 0 };
  const nx = ax / norm;
  const ny = ay / norm;
  const nz = az / norm;

  if (nz < -0.9999) {
    // Flip 180° autour de X (au-dessus la tête)
    return { w: 0, x: 1, y: 0, z: 0 };
  }
  const w = 1.0 + nz;
  const x = -ny;
  const y = nx;
  const z = 0;
  return quatNormalize({ w, x, y, z });
}

/** Extrait Roll, Pitch, Yaw en degrés d'un quaternion (convention ZYX) */
function quatToEuler(q) {
  const { w, x, y, z } = q;

  const sinr_cosp = 2 * (w * x + y * z);
  const cosr_cosp = 1 - 2 * (x * x + y * y);
  const roll = Math.atan2(sinr_cosp, cosr_cosp) * RAD_TO_DEG;

  const sinp = 2 * (w * y - z * x);
  const pitch = (Math.abs(sinp) >= 1 ? Math.sign(sinp) * 90 : Math.asin(sinp) * RAD_TO_DEG);

  const siny_cosp = 2 * (w * z + x * y);
  const cosy_cosp = 1 - 2 * (y * y + z * z);
  const yaw = Math.atan2(siny_cosp, cosy_cosp) * RAD_TO_DEG;

  return { roll, pitch, yaw };
}

/** Convertit un quaternion en matrix3d CSS (column-major OpenGL order) */
function quatToCssMatrix3d(q) {
  const { w, x, y, z } = q;
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;

  const m00 = 1 - (yy + zz);
  const m01 = xy + wz;
  const m02 = xz - wy;

  const m10 = xy - wz;
  const m11 = 1 - (xx + zz);
  const m12 = yz + wx;

  const m20 = xz + wy;
  const m21 = yz - wx;
  const m22 = 1 - (xx + yy);

  // CSS matrix3d(a1,b1,c1,d1, a2,b2,c2,d2, a3,b3,c3,d3, a4,b4,c4,d4)
  // col-major: each column is [ax, ay, az, 0]
  return `matrix3d(${m00},${m10},${m20},0, ${m01},${m11},${m21},0, ${m02},${m12},${m22},0, 0,0,0,1)`;
}

// --- Madgwick AHRS en JS (algorithme de référence, Sebastian Madgwick 2010) ---
// Réf: https://x-io.co.uk/open-source-imu-and-ahrs-algorithms/

function createMadgwickFilter(betaParam = 0.04) {
  let beta = betaParam;
  let q0 = 1, q1 = 0, q2 = 0, q3 = 0;

  function update(gx, gy, gz, ax, ay, az, dt) {
    // gx/gy/gz en rad/s, ax/ay/az normalisés ou en g
    let recipNorm;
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

  function updateAccelOnly(ax, ay, az) {
    const qTarget = quatFromAccelVector(ax, ay, az);
    const current = { w: q0, x: q1, y: q2, z: q3 };
    const blended = quatSlerp(current, qTarget, 0.06);
    q0 = blended.w; q1 = blended.x; q2 = blended.y; q3 = blended.z;
  }

  function getQuaternion() {
    return { w: q0, x: q1, y: q2, z: q3 };
  }

  function setQuaternion(q) {
    q0 = q.w; q1 = q.x; q2 = q.y; q3 = q.z;
  }

  function reset() {
    q0 = 1; q1 = 0; q2 = 0; q3 = 0;
  }

  function setBeta(b) {
    beta = b;
  }

  return { update, updateAccelOnly, getQuaternion, setQuaternion, reset, setBeta };
}

// --- Filtre principal IMU ---

export function createImuSignalFilter(customConfig = {}) {
  const config = { ...IMU_CONFIG, ...customConfig };

  let isInitialized = false;
  let lastTimestamp = 0;
  let lastSensorTimestampMs = null;
  let stillnessDurationMs = 0;
  let isStationary = true;

  // Filtre Madgwick (quaternion interne)
  const madgwick = createMadgwickFilter(config.madgwickBeta || 0.04);

  // Quaternion de tarage (zéro utilisateur)
  let tareQuat = null;
  let isTareActive = false;

  // États filtrés (accéléromètre et gyroscope)
  let filteredAx = 0, filteredAy = 0, filteredAz = 1;
  let filteredGx = 0, filteredGy = 0, filteredGz = 0;

  // États stables (après deadband) pour accél / gyro
  let stableAx = 0, stableAy = 0, stableAz = 1;
  let stableGx = 0, stableGy = 0, stableGz = 0;

  // Angles stables (Euler dérivés du quaternion filtré)
  let stableRoll = 0, stablePitch = 0, stableYaw = 0;

  // Biais gyroscope estimé à l'arrêt
  let gyroBiasX = 0, gyroBiasY = 0, gyroBiasZ = 0;

  // Mémoire multi-caractéristiques BLE
  const characteristicsMemory = new Map();

  function reset() {
    isInitialized = false;
    lastTimestamp = 0;
    lastSensorTimestampMs = null;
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

  function tare() {
    // Le tarage sauvegarde le quaternion actuel inversé comme référence
    const q = madgwick.getQuaternion();
    tareQuat = quatConjugate(q);
    isTareActive = true;
  }

  function resetTare() {
    tareQuat = null;
    isTareActive = false;
  }

  function process(rawInput) {
    if (!rawInput) return null;

    // Décoder si paquet BLE brut
    const parsed = rawInput.rawAx !== undefined ? rawInput : parseImuMeasurement(rawInput);

    const timestamp = parsed.timestamp || Date.now();
    const hasSensorTs = typeof parsed.sensorTimestampMs === 'number'
      && Number.isFinite(parsed.sensorTimestampMs)
      && parsed.sensorTimestampMs >= 0;

    let dt;
    if (hasSensorTs) {
      if (lastSensorTimestampMs !== null) {
        const deltaMs = (parsed.sensorTimestampMs - lastSensorTimestampMs) >>> 0;
        dt = deltaMs > 0 ? Math.max(0.001, Math.min(0.2, deltaMs / 1000)) : 0.001;
      } else {
        dt = 0.02;
      }
      lastSensorTimestampMs = parsed.sensorTimestampMs;
    } else {
      dt = lastTimestamp > 0
        ? Math.max(0.001, Math.min(0.2, (timestamp - lastTimestamp) / 1000))
        : 0.02;
    }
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

    // Si le paquet fournit déjà un quaternion (capteur DMP/fusion embarquée)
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
        // Aligner Madgwick sur la première mesure d'accéléromètre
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

    // 1. Détection d'immobilité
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

    // 3. Mise à jour Madgwick AHRS (si pas de quaternion natif)
    if (!parsed.isQuaternion) {
      // Ajuster beta : fort au repos (correction accéléro), faible en mouvement (trust gyro)
      const beta = isStationary ? 0.08 : 0.01;
      madgwick.setBeta(beta);

      if (hasGyro) {
        madgwick.update(
          filteredGx * DEG_TO_RAD,
          filteredGy * DEG_TO_RAD,
          filteredGz * DEG_TO_RAD,
          filteredAx,
          filteredAy,
          filteredAz,
          dt
        );
      } else {
        // Sans gyro : fusion douce accéléromètre uniquement
        madgwick.updateAccelOnly(filteredAx, filteredAy, filteredAz);
      }
    }

    // 4. Quaternion résultant
    let resultQuat = madgwick.getQuaternion();

    // 5. Application du tarage (rotation dans le repère de référence)
    let displayQuat = resultQuat;
    if (isTareActive && tareQuat) {
      displayQuat = quatNormalize(quatMultiply(tareQuat, resultQuat));
    }

    // 6. Euler depuis le quaternion d'affichage (gamme complète, pas de clamp)
    const euler = quatToEuler(displayQuat);

    // 7. Deadband continu sur les angles (uniquement à l'arrêt)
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
      sensorTimestampMs: hasSensorTs ? parsed.sensorTimestampMs : null,
      dt,
      format: parsed.format,
      // Accéléromètre et gyroscope stabilisés
      ax: stableAx,
      ay: stableAy,
      az: stableAz,
      gx: stableGx,
      gy: stableGy,
      gz: stableGz,
      // Angles Euler complets (±180° sans clamp)
      roll: stableRoll,
      pitch: stablePitch,
      yaw: stableYaw,
      // Quaternion complet pour affichage 3D (matrix3d)
      quaternion: displayQuat,
      matrix3d: quatToCssMatrix3d(displayQuat),
      isQuaternion: true,
      // Brut pour monitoring
      rawAx,
      rawAy,
      rawAz,
      rawGx,
      rawGy,
      rawGz,
      rawRoll: parsed.rawRoll || euler.roll,
      rawPitch: parsed.rawPitch || euler.pitch,
      norm: Math.hypot(stableAx, stableAy, stableAz),
      // État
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
