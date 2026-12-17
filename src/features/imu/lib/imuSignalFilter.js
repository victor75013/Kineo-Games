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
  if (![ax, ay, az].every(Number.isFinite)) {
    return { w: 1, x: 0, y: 0, z: 0 };
  }

  const norm = Math.hypot(ax, ay, az);
  if (!Number.isFinite(norm) || norm < 0.001) return { w: 1, x: 0, y: 0, z: 0 };
  const nx = ax / norm;
  const ny = ay / norm;
  const nz = az / norm;

  if (1 + nz <= Number.EPSILON) {
    // Flip 180° autour de X (au-dessus la tête)
    return { w: 0, x: 1, y: 0, z: 0 };
  }
  const w = 1.0 + nz;
  const x = ny;
  const y = -nx;
  const z = 0;
  return quatNormalize({ w, x, y, z });
}

function quatFromRotationMatrix(matrix) {
  const trace = matrix[0][0] + matrix[1][1] + matrix[2][2];
  let w, x, y, z;

  if (trace > 0) {
    const scale = 2 * Math.sqrt(Math.max(0, trace + 1));
    if (scale < 1e-8) return null;
    w = 0.25 * scale;
    x = (matrix[2][1] - matrix[1][2]) / scale;
    y = (matrix[0][2] - matrix[2][0]) / scale;
    z = (matrix[1][0] - matrix[0][1]) / scale;
  } else if (matrix[0][0] > matrix[1][1] && matrix[0][0] > matrix[2][2]) {
    const scale = 2 * Math.sqrt(Math.max(0, 1 + matrix[0][0] - matrix[1][1] - matrix[2][2]));
    if (scale < 1e-8) return null;
    w = (matrix[2][1] - matrix[1][2]) / scale;
    x = 0.25 * scale;
    y = (matrix[0][1] + matrix[1][0]) / scale;
    z = (matrix[0][2] + matrix[2][0]) / scale;
  } else if (matrix[1][1] > matrix[2][2]) {
    const scale = 2 * Math.sqrt(Math.max(0, 1 + matrix[1][1] - matrix[0][0] - matrix[2][2]));
    if (scale < 1e-8) return null;
    w = (matrix[0][2] - matrix[2][0]) / scale;
    x = (matrix[0][1] + matrix[1][0]) / scale;
    y = 0.25 * scale;
    z = (matrix[1][2] + matrix[2][1]) / scale;
  } else {
    const scale = 2 * Math.sqrt(Math.max(0, 1 + matrix[2][2] - matrix[0][0] - matrix[1][1]));
    if (scale < 1e-8) return null;
    w = (matrix[1][0] - matrix[0][1]) / scale;
    x = (matrix[0][2] + matrix[2][0]) / scale;
    y = (matrix[1][2] + matrix[2][1]) / scale;
    z = 0.25 * scale;
  }

  const quaternion = quatNormalize({ w, x, y, z });
  return [quaternion.w, quaternion.x, quaternion.y, quaternion.z].every(Number.isFinite)
    ? quaternion
    : null;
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

function createMadgwickFilter(config) {
  const validGain = (value) => Number.isFinite(value) && value >= 0;
  const motion = validGain(config.madgwickBetaMotion) ? config.madgwickBetaMotion : IMU_CONFIG.madgwickBetaMotion;
  const rest = validGain(config.madgwickBetaRest) ? config.madgwickBetaRest : IMU_CONFIG.madgwickBetaRest;
  const max = validGain(config.madgwickBetaRestMax) ? Math.max(rest, config.madgwickBetaRestMax) : rest;
  const theta = config.madgwickThetaCDeg;
  const ecSquared = Number.isFinite(theta) && theta > 0 && theta <= 180
    ? (2 * Math.sin((theta * Math.PI / 180) / 2)) ** 2 : 0;
  let betaBase = motion;
  let adaptiveRest = false;

  function effectiveBeta(errorSquared) {
    if (!Number.isFinite(errorSquared) || errorSquared <= 0) return betaBase;
    const weight = errorSquared / (errorSquared + ecSquared);
    return Math.min(max, betaBase + (max - betaBase) * weight);
  }

  let q0 = 1, q1 = 0, q2 = 0, q3 = 0;
  let magHardIron = [0, 0, 0];
  let magSoftIron = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  let magAxisOrder = [0, 1, 2];
  let magAxisSign = [1, 1, 1];

  function correctMagnetometer(mx, my, mz) {
    const hardCorrected = [
      mx - (magHardIron[0] || 0),
      my - (magHardIron[1] || 0),
      mz - (magHardIron[2] || 0)
    ];

    const softCorrected = [0, 0, 0];
    for (let row = 0; row < 3; row += 1) {
      softCorrected[row] =
        (magSoftIron[row]?.[0] || 0) * hardCorrected[0] +
        (magSoftIron[row]?.[1] || 0) * hardCorrected[1] +
        (magSoftIron[row]?.[2] || 0) * hardCorrected[2];
    }

    return [
      softCorrected[magAxisOrder[0] ?? 0] * (magAxisSign[0] ?? 1),
      softCorrected[magAxisOrder[1] ?? 1] * (magAxisSign[1] ?? 1),
      softCorrected[magAxisOrder[2] ?? 2] * (magAxisSign[2] ?? 1)
    ];
  }

  function initializeFromAccelMag(ax, ay, az, mx, my, mz) {
    if (![ax, ay, az, mx, my, mz].every(Number.isFinite)) {
      return false;
    }

    const accNorm = Math.hypot(ax, ay, az);
    if (!Number.isFinite(accNorm) || accNorm < 0.001) {
      return false;
    }
    ax /= accNorm;
    ay /= accNorm;
    az /= accNorm;

    [mx, my, mz] = correctMagnetometer(mx, my, mz);
    const magNorm = Math.hypot(mx, my, mz);
    if (!Number.isFinite(magNorm) || magNorm < 0.001) {
      return false;
    }
    mx /= magNorm;
    my /= magNorm;
    mz /= magNorm;

    const verticalMag = ax * mx + ay * my + az * mz;
    let hx = mx - verticalMag * ax;
    let hy = my - verticalMag * ay;
    let hz = mz - verticalMag * az;
    const horizontalNorm = Math.hypot(hx, hy, hz);
    if (!Number.isFinite(horizontalNorm) || horizontalNorm < 0.001) {
      return false;
    }
    hx /= horizontalNorm;
    hy /= horizontalNorm;
    hz /= horizontalNorm;

    let yx = ay * hz - az * hy;
    let yy = az * hx - ax * hz;
    let yz = ax * hy - ay * hx;
    const yNorm = Math.hypot(yx, yy, yz);
    if (!Number.isFinite(yNorm) || yNorm < 0.001) {
      return false;
    }
    yx /= yNorm;
    yy /= yNorm;
    yz /= yNorm;

    hx = yy * az - yz * ay;
    hy = yz * ax - yx * az;
    hz = yx * ay - yy * ax;

    const rotation = [
      [hx, hy, hz],
      [yx, yy, yz],
      [ax, ay, az]
    ];
    const quaternion = quatFromRotationMatrix(rotation);
    if (!quaternion) {
      return false;
    }

    q0 = quaternion.w;
    q1 = quaternion.x;
    q2 = quaternion.y;
    q3 = quaternion.z;
    return true;
  }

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

      let beta = betaBase;
      if (adaptiveRest && Number.isFinite(aNorm)) {
        const f1 = _2q1 * q3 - _2q0 * q2 - ax;
        const f2 = _2q0 * q1 + _2q2 * q3 - ay;
        const f3 = 1 - 2 * (q1q1 + q2q2) - az;
        beta = effectiveBeta(f1 * f1 + f2 * f2 + f3 * f3);
      }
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

  function update9(gx, gy, gz, ax, ay, az, mx, my, mz, dt) {
    if (![gx, gy, gz, ax, ay, az, mx, my, mz, dt].every((value) => Number.isFinite(value))) {
      return;
    }

    const accNorm = Math.hypot(ax, ay, az);
    const magNorm = Math.hypot(mx, my, mz);
    if (accNorm < 0.001 || magNorm < 0.001) {
      update(gx, gy, gz, ax, ay, az, dt);
      return;
    }

    ax /= accNorm;
    ay /= accNorm;
    az /= accNorm;

    [mx, my, mz] = correctMagnetometer(mx, my, mz);

    const correctedMagNorm = Math.hypot(mx, my, mz);
    if (correctedMagNorm < 0.001) {
      update(gx, gy, gz, ax, ay, az, dt);
      return;
    }
    mx /= correctedMagNorm;
    my /= correctedMagNorm;
    mz /= correctedMagNorm;

    let qDot1 = 0.5 * (-q1 * gx - q2 * gy - q3 * gz);
    let qDot2 = 0.5 * (q0 * gx + q2 * gz - q3 * gy);
    let qDot3 = 0.5 * (q0 * gy - q1 * gz + q3 * gx);
    let qDot4 = 0.5 * (q0 * gz + q1 * gy - q2 * gx);

    const _2q0 = 2 * q0;
    const _2q1 = 2 * q1;
    const _2q2 = 2 * q2;
    const _2q3 = 2 * q3;

    const q0q0 = q0 * q0;
    const q1q1 = q1 * q1;
    const q2q2 = q2 * q2;
    const q3q3 = q3 * q3;

    const hx = 2 * mx * (0.5 - q2q2 - q3q3)
      + 2 * my * (q1 * q2 - q0 * q3)
      + 2 * mz * (q1 * q3 + q0 * q2);
    const hy = 2 * mx * (q1 * q2 + q0 * q3)
      + 2 * my * (0.5 - q1q1 - q3q3)
      + 2 * mz * (q2 * q3 - q0 * q1);
    const hz = 2 * mx * (q1 * q3 - q0 * q2)
      + 2 * my * (q2 * q3 + q0 * q1)
      + 2 * mz * (0.5 - q1q1 - q2q2);

    const bx = Math.hypot(hx, hy);
    const bz = hz;
    const _2bx = 2 * bx;
    const _2bz = 2 * bz;

    const f1 = _2q1 * q3 - _2q0 * q2 - ax;
    const f2 = _2q0 * q1 + _2q2 * q3 - ay;
    const f3 = 2 * (0.5 - q1q1 - q2q2) - az;

    const f4 = _2bx * (0.5 - q2q2 - q3q3)
      + _2bz * (q1 * q3 - q0 * q2) - mx;
    const f5 = _2bx * (q1 * q2 - q0 * q3)
      + _2bz * (q0 * q1 + q2 * q3) - my;
    const f6 = _2bx * (q0 * q2 + q1 * q3)
      + _2bz * (0.5 - q1q1 - q2q2) - mz;

    const J = [
      [-_2q2,  2 * q1, 0,     -_2bz * q2, -2 * bx * q3 + _2bz * q1, 2 * bx * q2],
      [ 2 * q3, 2 * q0, -4 * q1, _2bz * q3, 2 * bx * q2 + _2bz * q0, 2 * bx * q3 - 4 * bz * q1],
      [-_2q0,  2 * q3, -4 * q2, -4 * bx * q2 - _2bz * q0, 2 * bx * q1 + _2bz * q3, 2 * bx * q0 - 4 * bz * q2],
      [ 2 * q1, 2 * q2, 0,     -4 * bx * q3 + _2bz * q1, -2 * bx * q0 + _2bz * q2, 2 * bx * q1]
    ];
    const f = [f1, f2, f3, f4, f5, f6];

    const s0 = J[0].reduce((sum, value, index) => sum + value * f[index], 0);
    const s1 = J[1].reduce((sum, value, index) => sum + value * f[index], 0);
    const s2 = J[2].reduce((sum, value, index) => sum + value * f[index], 0);
    const s3 = J[3].reduce((sum, value, index) => sum + value * f[index], 0);

    const gradientNorm = Math.hypot(s0, s1, s2, s3) || 1;

    let beta = betaBase;
    if (adaptiveRest && Number.isFinite(accNorm) && Number.isFinite(correctedMagNorm)) {
      const eaSquared = f1 * f1 + f2 * f2 + f3 * f3;
      const emSquared = f4 * f4 + f5 * f5 + f6 * f6;
      beta = effectiveBeta((eaSquared + emSquared) / 2);
    }
    qDot1 -= beta * s0 / gradientNorm;
    qDot2 -= beta * s1 / gradientNorm;
    qDot3 -= beta * s2 / gradientNorm;
    qDot4 -= beta * s3 / gradientNorm;

    q0 += qDot1 * dt;
    q1 += qDot2 * dt;
    q2 += qDot3 * dt;
    q3 += qDot4 * dt;

    const quaternionNorm = Math.hypot(q0, q1, q2, q3) || 1;
    q0 /= quaternionNorm;
    q1 /= quaternionNorm;
    q2 /= quaternionNorm;
    q3 /= quaternionNorm;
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

  function selectBeta(isStationary, stillnessDurationMs, dt) {
    betaBase = isStationary ? rest : motion;
    // Au démarrage, isStationary peut précéder la confirmation du repos.
    adaptiveRest = config.madgwickAdaptiveRestEnabled === true
      && isStationary && stillnessDurationMs >= config.restHoldDurationMs
      && ecSquared > 0 && max > rest
      && dt > 0 && dt * 1000 <= config.madgwickAdaptiveMaxDtMs;
  }

  function setMagnetometerCalibration(calibration) {
    if (!calibration) return;
    if (Array.isArray(calibration.hardIron) && calibration.hardIron.length === 3) {
      magHardIron = calibration.hardIron.slice();
    }
    if (Array.isArray(calibration.softIron) && calibration.softIron.length === 3) {
      magSoftIron = calibration.softIron.map((row) => Array.isArray(row) ? row.slice() : [0, 0, 0]);
    }
    if (Array.isArray(calibration.axisOrder) && calibration.axisOrder.length === 3) {
      magAxisOrder = calibration.axisOrder.slice();
    }
    if (Array.isArray(calibration.axisSign) && calibration.axisSign.length === 3) {
      magAxisSign = calibration.axisSign.slice();
    }
  }

  return {
    update,
    updateAccelOnly,
    update9,
    getQuaternion,
    setQuaternion,
    initializeFromAccelMag,
    reset,
    selectBeta,
    setMagnetometerCalibration
  };
}

// --- Filtre principal IMU ---

export function createImuSignalFilter(customConfig = {}) {
  const config = { ...IMU_CONFIG, ...customConfig };

  let isInitialized = false;
  let lastReceivedAtMs = null;
  let lastSensorTimestampMs = null;
  let stillnessDurationMs = 0;
  let isStationary = true;

  // Filtre Madgwick (quaternion interne)
  const madgwick = createMadgwickFilter(config);
  madgwick.setMagnetometerCalibration({
    hardIron: config.magHardIron,
    softIron: config.magSoftIron,
    axisOrder: config.magAxisOrder,
    axisSign: config.magAxisSign
  });

  let latestMag = null;
  let lastMagSensorTimestampMs = null;
  let latestMagSequence = 0;
  let hasMagneticInitialization = false;
  let hasManualTareOccurred = false;
  let lastMagInitializationAttemptSequence = null;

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

  function setMagnetometerMeasurement(magnetometer) {
    const sensorTimestampMs = magnetometer?.sensorTimestampMs ?? null;
    if (sensorTimestampMs !== null) {
      if (lastMagSensorTimestampMs !== null
        && ((sensorTimestampMs - lastMagSensorTimestampMs) | 0) <= 0) {
        return false;
      }
      lastMagSensorTimestampMs = sensorTimestampMs;
    }

    // Une mesure invalide annule la précédente sans effacer la référence chronologique.
    latestMag = null;
    if (!magnetometer || magnetometer.invalid) return false;

    const mx = Number(magnetometer.mx);
    const my = Number(magnetometer.my);
    const mz = Number(magnetometer.mz);
    if (![mx, my, mz].every(Number.isFinite)) return false;

    const norm = Math.hypot(mx, my, mz);
    if (norm < (config.magNormMin ?? 20) || norm > (config.magNormMax ?? 70)) {
      return false;
    }

    latestMag = { mx, my, mz, sensorTimestampMs, receivedAtMs: performance.now() };
    latestMagSequence += 1;
    return true;
  }

  function getFreshMagnetometer(imuTimestampMs, nowMs) {
    if (config.magEnabled === false || !latestMag) return null;
    const maxAgeMs = config.magFusionMaxAgeMs ?? 200;
    if (nowMs - latestMag.receivedAtMs > maxAgeMs) return null;
    if (imuTimestampMs !== null && latestMag.sensorTimestampMs !== null) {
      const ageMs = (imuTimestampMs - latestMag.sensorTimestampMs) | 0;
      if (ageMs < 0 || ageMs > maxAgeMs) return null;
    }
    return latestMag;
  }

  function reset() {
    isInitialized = false;
    lastReceivedAtMs = null;
    lastSensorTimestampMs = null;
    stillnessDurationMs = 0;
    isStationary = true;
    latestMag = null;
    lastMagSensorTimestampMs = null;
    latestMagSequence = 0;
    hasMagneticInitialization = false;
    hasManualTareOccurred = false;
    lastMagInitializationAttemptSequence = null;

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
    hasManualTareOccurred = true;
    stableRoll = 0;
    stablePitch = 0;
    stableYaw = 0;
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

    const receivedAtMs = performance.now();
    let dt;
    if (hasSensorTs) {
      if (lastSensorTimestampMs !== null) {
        const deltaMs = (parsed.sensorTimestampMs - lastSensorTimestampMs) | 0;
        if (deltaMs <= 0) return null;
        dt = Math.max(0.001, Math.min(0.2, deltaMs / 1000));
      } else {
        dt = 0.02;
      }
      lastSensorTimestampMs = parsed.sensorTimestampMs;
    } else {
      dt = lastReceivedAtMs !== null
        ? Math.max(0.001, Math.min(0.2, (receivedAtMs - lastReceivedAtMs) / 1000))
        : 0.02;
    }
    lastReceivedAtMs = receivedAtMs;

    let rawAx = parsed.ax;
    let rawAy = parsed.ay;
    let rawAz = parsed.az;
    let rawGx = parsed.gx;
    let rawGy = parsed.gy;
    let rawGz = parsed.gz;

    let mergedGyroFromCharacteristics = false;
    // Fusion multi-caractéristiques BLE
    if (parsed.uuid) {
      const isGyroOnly = (parsed.format === 'float32x3' || parsed.format === 'int16x3') && parsed.rawGx === 0;
      const isAccelOnly = (parsed.format === 'float32x3' || parsed.format === 'int16x3') && parsed.rawGx === 0;

      characteristicsMemory.set(parsed.uuid, { isGyroOnly, isAccelOnly, receivedAtMs, data: parsed });

      characteristicsMemory.forEach((entry, otherUuid) => {
        if (otherUuid !== parsed.uuid && receivedAtMs - entry.receivedAtMs < 500) {
          if (isAccelOnly && entry.isGyroOnly) {
            rawGx = entry.data.gx; rawGy = entry.data.gy; rawGz = entry.data.gz;
            mergedGyroFromCharacteristics = true;
          } else if (isGyroOnly && entry.isAccelOnly) {
            rawAx = entry.data.ax; rawAy = entry.data.ay; rawAz = entry.data.az;
          }
        }
      });
    }

    const SIX_AXIS_FORMATS = new Set(['ascii-6axis', 'float32x6', 'int16x6-ts', 'int16x6-be', 'int16x6']);
    const ACCEL_ONLY_FORMATS = new Set(['ascii-3axis', 'float32x3', 'int16x3-be', 'int16x3', 'fallback']);
    const hasGyro = typeof parsed.hasGyro === 'boolean'
      ? parsed.hasGyro
      : SIX_AXIS_FORMATS.has(parsed.format)
        ? true
        : ACCEL_ONLY_FORMATS.has(parsed.format)
          ? mergedGyroFromCharacteristics
          : Number.isFinite(rawGx) && Number.isFinite(rawGy) && Number.isFinite(rawGz);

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
        const initialMag = getFreshMagnetometer(hasSensorTs ? parsed.sensorTimestampMs : null, receivedAtMs);
        if (initialMag) {
          lastMagInitializationAttemptSequence = latestMagSequence;
          hasMagneticInitialization = madgwick.initializeFromAccelMag(
            rawAx, rawAy, rawAz,
            initialMag.mx, initialMag.my, initialMag.mz
          );
        }

        if (!hasMagneticInitialization) {
          madgwick.setQuaternion(quatFromAccelVector(rawAx, rawAy, rawAz));
        }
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
      madgwick.selectBeta(isStationary, stillnessDurationMs, dt);

      const freshMag = getFreshMagnetometer(hasSensorTs ? parsed.sensorTimestampMs : null, receivedAtMs);
      if (freshMag
        && !hasMagneticInitialization
        && latestMagSequence !== lastMagInitializationAttemptSequence) {
        lastMagInitializationAttemptSequence = latestMagSequence;
        const previousQuat = madgwick.getQuaternion();
        const previousDisplayQuat = isTareActive && tareQuat
          ? quatNormalize(quatMultiply(tareQuat, previousQuat))
          : previousQuat;
        hasMagneticInitialization = madgwick.initializeFromAccelMag(
          filteredAx, filteredAy, filteredAz,
          freshMag.mx, freshMag.my, freshMag.mz
        );
        if (hasMagneticInitialization && isTareActive && tareQuat) {
          const magQuat = madgwick.getQuaternion();
          tareQuat = quatNormalize(quatMultiply(previousDisplayQuat, quatConjugate(magQuat)));
        }
      }

      if (hasGyro) {
        if (freshMag && hasMagneticInitialization) {
          madgwick.update9(
            filteredGx * DEG_TO_RAD,
            filteredGy * DEG_TO_RAD,
            filteredGz * DEG_TO_RAD,
            filteredAx,
            filteredAy,
            filteredAz,
            freshMag.mx,
            freshMag.my,
            freshMag.mz,
            dt
          );
        } else {
          madgwick.update(
            filteredGx * DEG_TO_RAD,
            filteredGy * DEG_TO_RAD,
            filteredGz * DEG_TO_RAD,
            filteredAx,
            filteredAy,
            filteredAz,
            dt
          );
        }
      } else if (!hasMagneticInitialization) {
        // Sans gyro : fusion douce accéléromètre uniquement
        madgwick.updateAccelOnly(filteredAx, filteredAy, filteredAz);
      }
    }

    // 4. Quaternion résultant
    let resultQuat = madgwick.getQuaternion();
    // For short vertical gestures around rest, the change in total acceleration
    // above or below 1 g gives the direction regardless of the sensor mounting.
    const verticalAccelerationG = parsed.isQuaternion ? 0 : Math.hypot(rawAx, rawAy, rawAz) - 1;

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
      verticalAccelerationG,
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
    saveCalibration() {
      const previous = { tareQuat, isTareActive, hasManualTareOccurred };
      return () => {
        ({ tareQuat, isTareActive, hasManualTareOccurred } = previous);
      };
    },
    getTareQuat: () => tareQuat,
    isStationary: () => isStationary,
    setMagnetometerMeasurement
  };
}
