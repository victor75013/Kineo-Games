/* --------------------------------------------------
   Fichier : src/features/imu/lib/parseImuMeasurement.js
   Rôle    : Décodage multi-formats robuste des paquets IMU bruts (Float32, Int16, Quaternions, ASCII)
   Qui le modifie : Développeur IMU / Signal Processing
-------------------------------------------------- */

import { IMU_CONFIG } from '../config/imuConfig.js';

const RAD_TO_DEG = 180 / Math.PI;
const DATA_6AXIS_CHAR_UUID = '19b10001-e8f2-537e-4f6c-d104768a1214';
export const MAG_DATA_CHAR_UUID = '19b10008-e8f2-537e-4f6c-d104768a1214';

function isData6AxisCharacteristic(uuid) {
  return typeof uuid === 'string' && uuid.trim().toLowerCase() === DATA_6AXIS_CHAR_UUID;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function isFiniteNumber(value) {
  return typeof value === 'number' && !Number.isNaN(value) && Number.isFinite(value);
}

function normalizeAcceleration(ax, ay, az) {
  const norm = Math.hypot(ax, ay, az);
  // Si la norme est proche de 9.81 m/s² (entre 4.5 et 25), conversion automatique en g
  if (norm > 4.5 && norm < 25.0) {
    return {
      ax: ax / IMU_CONFIG.gravityMps2,
      ay: ay / IMU_CONFIG.gravityMps2,
      az: az / IMU_CONFIG.gravityMps2,
      unitConverted: true,
      norm: norm / IMU_CONFIG.gravityMps2
    };
  }

  return { ax, ay, az, unitConverted: false, norm };
}

function tryParseAscii(bytes) {
  if (!bytes || bytes.length < 3) {
    return null;
  }

  const isAscii = bytes.every((b) => (b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9 || b === 0);
  if (!isAscii) {
    return null;
  }

  try {
    const text = String.fromCharCode(...bytes.filter((b) => b !== 0)).trim();
    const numbers = text
      .split(/[\s,;]+/)
      .map((val) => Number.parseFloat(val))
      .filter(isFiniteNumber);

    if (numbers.length >= 3) {
      const normAccel = normalizeAcceleration(numbers[0], numbers[1], numbers[2]);
      return {
        format: numbers.length >= 6 ? 'ascii-6axis' : 'ascii-3axis',
        ax: normAccel.ax,
        ay: normAccel.ay,
        az: normAccel.az,
        gx: numbers[3] || 0,
        gy: numbers[4] || 0,
        gz: numbers[5] || 0,
        norm: normAccel.norm
      };
    }
  } catch {
    return null;
  }

  return null;
}

function tryParseFloat32x6(view, length) {
  if (length < 24) {
    return null;
  }

  const ax = view.getFloat32(0, true);
  const ay = view.getFloat32(4, true);
  const az = view.getFloat32(8, true);
  const gx = view.getFloat32(12, true);
  const gy = view.getFloat32(16, true);
  const gz = view.getFloat32(20, true);

  if (![ax, ay, az, gx, gy, gz].every(isFiniteNumber)) {
    return null;
  }

  const normAccel = normalizeAcceleration(ax, ay, az);
  // Vérification de plausibilité physique
  if (normAccel.norm < 0.05 || normAccel.norm > 50) {
    return null;
  }

  return {
    format: 'float32x6',
    ax: normAccel.ax,
    ay: normAccel.ay,
    az: normAccel.az,
    gx,
    gy,
    gz,
    norm: normAccel.norm
  };
}

function tryParseFloat32x4Quaternion(view, length) {
  if (length < 16) {
    return null;
  }

  const q0 = view.getFloat32(0, true);
  const q1 = view.getFloat32(4, true);
  const q2 = view.getFloat32(8, true);
  const q3 = view.getFloat32(12, true);

  if (![q0, q1, q2, q3].every(isFiniteNumber)) {
    return null;
  }

  const qNorm = Math.hypot(q0, q1, q2, q3);
  if (qNorm < 0.7 || qNorm > 1.3) {
    return null;
  }

  // q0 = w, q1 = x, q2 = y, q3 = z
  const w = q0 / qNorm;
  const x = q1 / qNorm;
  const y = q2 / qNorm;
  const z = q3 / qNorm;

  const roll = Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)) * RAD_TO_DEG;
  const pitch = Math.atan2(2 * (w * y - z * x), Math.sqrt(1 - clamp(2 * (w * y - z * x), -1, 1) ** 2) || 1e-6) * RAD_TO_DEG;
  const yaw = Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)) * RAD_TO_DEG;

  // Accélération de gravité dérivée de l'orientation
  const ax = 2 * (x * z - w * y);
  const ay = 2 * (w * x + y * z);
  const az = w * w - x * x - y * y + z * z;

  return {
    format: 'float32x4-quat',
    ax,
    ay,
    az,
    gx: 0,
    gy: 0,
    gz: 0,
    roll,
    pitch,
    yaw,
    norm: 1.0,
    quaternion: { w, x, y, z }
  };
}

function tryParseFloat32x3(view, length) {
  if (length < 12) {
    return null;
  }

  const fx = view.getFloat32(0, true);
  const fy = view.getFloat32(4, true);
  const fz = view.getFloat32(8, true);

  if (![fx, fy, fz].every(isFiniteNumber)) {
    return null;
  }

  const normAccel = normalizeAcceleration(fx, fy, fz);
  // Si la norme est dans une plage physique plausible pour un accéléromètre
  if (normAccel.norm < 0.1 || normAccel.norm > 50.0 || Math.abs(fx) > 50 || Math.abs(fy) > 50 || Math.abs(fz) > 50) {
    return null;
  }

  return {
    format: 'float32x3',
    ax: normAccel.ax,
    ay: normAccel.ay,
    az: normAccel.az,
    gx: 0,
    gy: 0,
    gz: 0,
    norm: normAccel.norm
  };
}

function tryParseInt16x6WithTimestamp(view, length) {
  if (length !== 16) {
    return null;
  }

  const ax = view.getInt16(0, true) / IMU_CONFIG.accelInt16Scale;
  const ay = view.getInt16(2, true) / IMU_CONFIG.accelInt16Scale;
  const az = view.getInt16(4, true) / IMU_CONFIG.accelInt16Scale;
  const gx = view.getInt16(6, true) / IMU_CONFIG.gyroInt16Scale;
  const gy = view.getInt16(8, true) / IMU_CONFIG.gyroInt16Scale;
  const gz = view.getInt16(10, true) / IMU_CONFIG.gyroInt16Scale;
  const sensorTimestampMs = view.getUint32(12, true);

  return {
    format: 'int16x6-ts',
    ax,
    ay,
    az,
    gx,
    gy,
    gz,
    norm: Math.hypot(ax, ay, az),
    sensorTimestampMs
  };
}

function tryParseInt16x6(view, length) {
  if (length < 12) {
    return null;
  }

  // Test Little-Endian d'abord
  const axLE = view.getInt16(0, true) / IMU_CONFIG.accelInt16Scale;
  const ayLE = view.getInt16(2, true) / IMU_CONFIG.accelInt16Scale;
  const azLE = view.getInt16(4, true) / IMU_CONFIG.accelInt16Scale;
  const gxLE = view.getInt16(6, true) / IMU_CONFIG.gyroInt16Scale;
  const gyLE = view.getInt16(8, true) / IMU_CONFIG.gyroInt16Scale;
  const gzLE = view.getInt16(10, true) / IMU_CONFIG.gyroInt16Scale;
  const normLE = Math.hypot(axLE, ayLE, azLE);

  // Test Big-Endian
  const axBE = view.getInt16(0, false) / IMU_CONFIG.accelInt16Scale;
  const ayBE = view.getInt16(2, false) / IMU_CONFIG.accelInt16Scale;
  const azBE = view.getInt16(4, false) / IMU_CONFIG.accelInt16Scale;
  const gxBE = view.getInt16(6, false) / IMU_CONFIG.gyroInt16Scale;
  const gyBE = view.getInt16(8, false) / IMU_CONFIG.gyroInt16Scale;
  const gzBE = view.getInt16(10, false) / IMU_CONFIG.gyroInt16Scale;
  const normBE = Math.hypot(axBE, ayBE, azBE);

  // Choix de l'endianness qui se rapproche le plus de 1g (gravité terrestre)
  const isBEBetter = Math.abs(normBE - 1.0) < Math.abs(normLE - 1.0) && normBE > 0.5 && normBE < 2.0;

  if (isBEBetter) {
    return {
      format: 'int16x6-be',
      ax: axBE,
      ay: ayBE,
      az: azBE,
      gx: gxBE,
      gy: gyBE,
      gz: gzBE,
      norm: normBE
    };
  }

  return {
    format: 'int16x6',
    ax: axLE,
    ay: ayLE,
    az: azLE,
    gx: gxLE,
    gy: gyLE,
    gz: gzLE,
    norm: normLE
  };
}

function tryParseInt16x3(view, length) {
  if (length < 6) {
    return null;
  }

  const axLE = view.getInt16(0, true) / IMU_CONFIG.accelInt16Scale;
  const ayLE = view.getInt16(2, true) / IMU_CONFIG.accelInt16Scale;
  const azLE = view.getInt16(4, true) / IMU_CONFIG.accelInt16Scale;
  const normLE = Math.hypot(axLE, ayLE, azLE);

  const axBE = view.getInt16(0, false) / IMU_CONFIG.accelInt16Scale;
  const ayBE = view.getInt16(2, false) / IMU_CONFIG.accelInt16Scale;
  const azBE = view.getInt16(4, false) / IMU_CONFIG.accelInt16Scale;
  const normBE = Math.hypot(axBE, ayBE, azBE);

  const isBEBetter = Math.abs(normBE - 1.0) < Math.abs(normLE - 1.0) && normBE > 0.5 && normBE < 2.0;

  if (isBEBetter) {
    return {
      format: 'int16x3-be',
      ax: axBE,
      ay: ayBE,
      az: azBE,
      gx: 0,
      gy: 0,
      gz: 0,
      norm: normBE
    };
  }

  return {
    format: 'int16x3',
    ax: axLE,
    ay: ayLE,
    az: azLE,
    gx: 0,
    gy: 0,
    gz: 0,
    norm: normLE
  };
}

function parseFallback(bytes) {
  const b0 = bytes?.[0] ?? 127;
  const b1 = bytes?.[1] ?? 127;
  const b2 = bytes?.[2] ?? 127;

  const ax = (b0 - 127) / 127;
  const ay = (b1 - 127) / 127;
  const az = (b2 - 127) / 127;

  return {
    format: 'fallback',
    ax,
    ay,
    az,
    gx: 0,
    gy: 0,
    gz: 0,
    norm: Math.hypot(ax, ay, az) || 1.0
  };
}

export function parseRawPayload(bytes, uuid = '') {
  if (!bytes || bytes.length === 0) {
    return parseFallback([]);
  }

  const length = bytes.length;
  const buffer = Uint8Array.from(bytes).buffer;
  const view = new DataView(buffer);

  // 0. Protocole KINEO_SENSOR (19b10001) : 16 octets stricts Int16x6 + Uint32 LE
  if (isData6AxisCharacteristic(uuid) && length === 16) {
    return tryParseInt16x6WithTimestamp(view, length);
  }

  // 1. Chaîne ASCII (CSV)
  const asciiResult = tryParseAscii(bytes);
  if (asciiResult) {
    return asciiResult;
  }

  // 2. 24 octets : Float32x6 (ax, ay, az, gx, gy, gz)
  if (length >= 24) {
    const f6 = tryParseFloat32x6(view, length);
    if (f6) {
      return f6;
    }
  }

  // 3. 16 octets : Quaternion Float32x4 (qw, qx, qy, qz)
  if (length === 16) {
    const q4 = tryParseFloat32x4Quaternion(view, length);
    if (q4) {
      return q4;
    }
  }

  // 4. 12 octets : Détection intelligente entre Float32x3 (ArduinoBLE standard) et Int16x6
  if (length >= 12) {
    const f3 = tryParseFloat32x3(view, length);
    const i6 = tryParseInt16x6(view, length);

    // Si f3 est valide, vérifier si c'est plus vraisemblable que int16x6
    if (f3 && (!i6 || Math.abs(f3.norm - 1.0) < Math.abs(i6.norm - 1.0) || Math.abs(i6.gx) > 50 || Math.abs(i6.gy) > 50)) {
      return f3;
    }

    if (i6) {
      return i6;
    }

    if (f3) {
      return f3;
    }
  }

  // 5. 6 octets : Int16x3 (triplet accélération)
  if (length >= 6) {
    const i3 = tryParseInt16x3(view, length);
    if (i3) {
      return i3;
    }
  }

  // 6. Repli
  return parseFallback(bytes);
}

export function parseImuMeasurement(measurement) {
  if (measurement && typeof measurement.roll === 'number' && typeof measurement.ax === 'number') {
    return measurement;
  }

  const bytes = measurement?.bytes || [];
  const parsed = parseRawPayload(bytes, measurement?.uuid || '');

  // Si le quaternion a déjà calculé roll et pitch
  let roll = parsed.roll;
  let pitch = parsed.pitch;
  let yaw = parsed.yaw || 0;

  if (typeof roll !== 'number' || typeof pitch !== 'number') {
    const denomRoll = parsed.az || 1e-6;
    const denomPitch = Math.hypot(parsed.ay, parsed.az) || 1e-6;

    roll = Math.atan2(parsed.ay, denomRoll) * RAD_TO_DEG;
    pitch = Math.atan2(-parsed.ax, denomPitch) * RAD_TO_DEG;
  }

  return {
    sourceType: measurement?.type || 'unknown',
    uuid: measurement?.uuid || '',
    timestamp: measurement?.timestamp || Date.now(),
    format: parsed.format,
    ax: parsed.ax,
    ay: parsed.ay,
    az: parsed.az,
    gx: parsed.gx,
    gy: parsed.gy,
    gz: parsed.gz,
    rawAx: parsed.ax,
    rawAy: parsed.ay,
    rawAz: parsed.az,
    rawGx: parsed.gx,
    rawGy: parsed.gy,
    rawGz: parsed.gz,
    norm: parsed.norm,
    roll,
    pitch,
    yaw,
    rawRoll: roll,
    rawPitch: pitch,
    rawYaw: yaw,
    isQuaternion: !!parsed.quaternion,
    quaternion: parsed.quaternion || null,
    sensorTimestampMs: typeof parsed.sensorTimestampMs === 'number' ? parsed.sensorTimestampMs : null
  };
}

export function parseMagnetometerMeasurement(measurement, includeInvalid = false) {
  const bytes = measurement?.bytes;
  if (!Array.isArray(bytes) || bytes.length !== 16) {
    return null;
  }

  const uuid = typeof measurement?.uuid === 'string'
    ? measurement.uuid.trim().toLowerCase()
    : '';
  if (uuid !== MAG_DATA_CHAR_UUID) {
    return null;
  }

  const buffer = Uint8Array.from(bytes).buffer;
  const view = new DataView(buffer);
  const mx = view.getFloat32(0, true);
  const my = view.getFloat32(4, true);
  const mz = view.getFloat32(8, true);
  const sensorTimestampMs = view.getUint32(12, true);

  if (![mx, my, mz].every(isFiniteNumber)) {
    return includeInvalid ? { sensorTimestampMs, invalid: true } : null;
  }

  return {
    format: 'float32x3-ts-mag',
    mx,
    my,
    mz,
    norm: Math.hypot(mx, my, mz),
    sensorTimestampMs,
    sourceType: measurement?.type || 'notification',
    uuid,
    timestamp: measurement?.timestamp || Date.now(),
    hex: measurement?.hex || ''
  };
}
