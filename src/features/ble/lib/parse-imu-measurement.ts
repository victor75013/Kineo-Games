/**
 * Parseur IMU Multi-Format Robuste - TypeScript
 * Décode: Float32, Int16, Quaternions, ASCII/CSV
 * Porté depuis l'implémentation JS existante avec types stricts
 */

import type {
  ParsedIMUMeasurement,
  IMUFormat,
  IMUSourceType,
  Quaternion,
  UUID
} from '../../../shared/types/imu';
import type { RawBLEMeasurement } from '../../../shared/types/ble';
import { DEFAULT_IMU_FILTER_CONFIG, type IMUFilterConfig } from '../config/ble-constants';

// ============================================================================
// Constantes & Utilitaires
// ============================================================================

const RAD_TO_DEG = 180 / Math.PI;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && !Number.isNaN(value) && Number.isFinite(value);
}

// ============================================================================
// Normalisation Accélération
// ============================================================================

interface NormalizedAccel {
  ax: number;
  ay: number;
  az: number;
  unitConverted: boolean;
  norm: number;
}

function normalizeAcceleration(ax: number, ay: number, az: number, gravityMps2: number): NormalizedAccel {
  const norm = Math.hypot(ax, ay, az);
  // Si norme proche de 9.81 m/s² (entre 4.5 et 25), conversion auto en g
  if (norm > 4.5 && norm < 25.0) {
    return {
      ax: ax / gravityMps2,
      ay: ay / gravityMps2,
      az: az / gravityMps2,
      unitConverted: true,
      norm: norm / gravityMps2
    };
  }
  return { ax, ay, az, unitConverted: false, norm };
}

// ============================================================================
// Parsers par Format
// ============================================================================

function tryParseAscii(bytes: readonly number[]): ParsedIMUMeasurement | null {
  if (bytes.length < 3) return null;

  const isAscii = bytes.every(b => (b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9 || b === 0);
  if (!isAscii) return null;

  try {
    const text = String.fromCharCode(...bytes.filter(b => b !== 0)).trim();
    const numbers = text
      .split(/[\s,;]+/)
      .map(v => Number.parseFloat(v))
      .filter(isFiniteNumber);

    if (numbers.length >= 3) {
      const normAccel = normalizeAcceleration(numbers[0], numbers[1], numbers[2], DEFAULT_IMU_FILTER_CONFIG.gravityMps2);
      return {
        sourceType: 'notification',
        uuid: '',
        timestamp: Date.now(),
        format: numbers.length >= 6 ? 'ascii-6axis' : 'ascii-3axis',
        ax: normAccel.ax,
        ay: normAccel.ay,
        az: normAccel.az,
        gx: numbers[3] ?? 0,
        gy: numbers[4] ?? 0,
        gz: numbers[5] ?? 0,
        rawAx: normAccel.ax,
        rawAy: normAccel.ay,
        rawAz: normAccel.az,
        rawGx: numbers[3] ?? 0,
        rawGy: numbers[4] ?? 0,
        rawGz: numbers[5] ?? 0,
        norm: normAccel.norm,
        rawRoll: 0,
        rawPitch: 0,
        rawYaw: 0,
        isQuaternion: false,
        quaternion: null,
        hex: bytes.map(b => b.toString(16).padStart(2, '0')).join(' ')
      };
    }
  } catch {
    return null;
  }
  return null;
}

function tryParseFloat32x6(view: DataView, length: number): ParsedIMUMeasurement | null {
  if (length < 24) return null;

  const ax = view.getFloat32(0, true);
  const ay = view.getFloat32(4, true);
  const az = view.getFloat32(8, true);
  const gx = view.getFloat32(12, true);
  const gy = view.getFloat32(16, true);
  const gz = view.getFloat32(20, true);

  if (![ax, ay, az, gx, gy, gz].every(isFiniteNumber)) return null;

  const normAccel = normalizeAcceleration(ax, ay, az, DEFAULT_IMU_FILTER_CONFIG.gravityMps2);
  // Vérification plausibilité physique
  if (normAccel.norm < 0.05 || normAccel.norm > 50) return null;

  return {
    sourceType: 'notification',
    uuid: '',
    timestamp: Date.now(),
    format: 'float32x6',
    ax: normAccel.ax,
    ay: normAccel.ay,
    az: normAccel.az,
    gx, gy, gz,
    rawAx: normAccel.ax,
    rawAy: normAccel.ay,
    rawAz: normAccel.az,
    rawGx: gx,
    rawGy: gy,
    rawGz: gz,
    norm: normAccel.norm,
    rawRoll: 0,
    rawPitch: 0,
    rawYaw: 0,
    isQuaternion: false,
    quaternion: null,
    hex: ''
  };
}

function tryParseFloat32x4Quaternion(view: DataView, length: number): ParsedIMUMeasurement | null {
  if (length < 16) return null;

  const q0 = view.getFloat32(0, true);
  const q1 = view.getFloat32(4, true);
  const q2 = view.getFloat32(8, true);
  const q3 = view.getFloat32(12, true);

  if (![q0, q1, q2, q3].every(isFiniteNumber)) return null;

  const qNorm = Math.hypot(q0, q1, q2, q3);
  if (qNorm < 0.7 || qNorm > 1.3) return null;

  // q0 = w, q1 = x, q2 = y, q3 = z
  const w = q0 / qNorm;
  const x = q1 / qNorm;
  const y = q2 / qNorm;
  const z = q3 / qNorm;

  const roll = Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)) * RAD_TO_DEG;
  const sinp = 2 * (w * y - z * x);
  const pitch = (Math.abs(sinp) >= 1 ? Math.sign(sinp) * 90 : Math.asin(sinp)) * RAD_TO_DEG;
  const yaw = Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)) * RAD_TO_DEG;

  // Accélération gravité dérivée orientation
  const ax = 2 * (x * z - w * y);
  const ay = 2 * (w * x + y * z);
  const az = w * w - x * x - y * y + z * z;

  return {
    sourceType: 'notification',
    uuid: '',
    timestamp: Date.now(),
    format: 'float32x4-quat',
    ax, ay, az,
    gx: 0, gy: 0, gz: 0,
    rawAx: ax, rawAy: ay, rawAz: az,
    rawGx: 0, rawGy: 0, rawGz: 0,
    norm: 1.0,
    rawRoll: roll,
    rawPitch: pitch,
    rawYaw: yaw,
    isQuaternion: true,
    quaternion: { w, x, y, z },
    hex: ''
  };
}

function tryParseFloat32x3(view: DataView, length: number): ParsedIMUMeasurement | null {
  if (length < 12) return null;

  const fx = view.getFloat32(0, true);
  const fy = view.getFloat32(4, true);
  const fz = view.getFloat32(8, true);

  if (![fx, fy, fz].every(isFiniteNumber)) return null;

  const normAccel = normalizeAcceleration(fx, fy, fz, DEFAULT_IMU_FILTER_CONFIG.gravityMps2);
  if (normAccel.norm < 0.1 || normAccel.norm > 50.0 || Math.abs(fx) > 50 || Math.abs(fy) > 50 || Math.abs(fz) > 50) {
    return null;
  }

  return {
    sourceType: 'notification',
    uuid: '',
    timestamp: Date.now(),
    format: 'float32x3',
    ax: normAccel.ax,
    ay: normAccel.ay,
    az: normAccel.az,
    gx: 0, gy: 0, gz: 0,
    rawAx: normAccel.ax,
    rawAy: normAccel.ay,
    rawAz: normAccel.az,
    rawGx: 0, rawGy: 0, rawGz: 0,
    norm: normAccel.norm,
    rawRoll: 0, rawPitch: 0, rawYaw: 0,
    isQuaternion: false,
    quaternion: null,
    hex: ''
  };
}

function tryParseInt16x6(view: DataView, length: number, config: IMUFilterConfig): ParsedIMUMeasurement | null {
  if (length < 12) return null;

  // Test Little-Endian
  const axLE = view.getInt16(0, true) / config.accelInt16Scale;
  const ayLE = view.getInt16(2, true) / config.accelInt16Scale;
  const azLE = view.getInt16(4, true) / config.accelInt16Scale;
  const gxLE = view.getInt16(6, true) / config.gyroInt16Scale;
  const gyLE = view.getInt16(8, true) / config.gyroInt16Scale;
  const gzLE = view.getInt16(10, true) / config.gyroInt16Scale;
  const normLE = Math.hypot(axLE, ayLE, azLE);

  // Test Big-Endian
  const axBE = view.getInt16(0, false) / config.accelInt16Scale;
  const ayBE = view.getInt16(2, false) / config.accelInt16Scale;
  const azBE = view.getInt16(4, false) / config.accelInt16Scale;
  const gxBE = view.getInt16(6, false) / config.gyroInt16Scale;
  const gyBE = view.getInt16(8, false) / config.gyroInt16Scale;
  const gzBE = view.getInt16(10, false) / config.gyroInt16Scale;
  const normBE = Math.hypot(axBE, ayBE, azBE);

  // Choix endianness qui se rapproche le plus de 1g
  const isBEBetter = Math.abs(normBE - 1.0) < Math.abs(normLE - 1.0) && normBE > 0.5 && normBE < 2.0;

  if (isBEBetter) {
    return {
      sourceType: 'notification',
      uuid: '',
      timestamp: Date.now(),
      format: 'int16x6-be',
      ax: axBE, ay: ayBE, az: azBE,
      gx: gxBE, gy: gyBE, gz: gzBE,
      rawAx: axBE, rawAy: ayBE, rawAz: azBE,
      rawGx: gxBE, rawGy: gyBE, rawGz: gzBE,
      norm: normBE,
      rawRoll: 0, rawPitch: 0, rawYaw: 0,
      isQuaternion: false,
      quaternion: null,
      hex: ''
    };
  }

  return {
    sourceType: 'notification',
    uuid: '',
    timestamp: Date.now(),
    format: 'int16x6',
    ax: axLE, ay: ayLE, az: azLE,
    gx: gxLE, gy: gyLE, gz: gzLE,
    rawAx: axLE, rawAy: ayLE, rawAz: azLE,
    rawGx: gxLE, rawGy: gyLE, rawGz: gzLE,
    norm: normLE,
    rawRoll: 0, rawPitch: 0, rawYaw: 0,
    isQuaternion: false,
    quaternion: null,
    hex: ''
  };
}

function tryParseInt16x3(view: DataView, length: number, config: IMUFilterConfig): ParsedIMUMeasurement | null {
  if (length < 6) return null;

  const axLE = view.getInt16(0, true) / config.accelInt16Scale;
  const ayLE = view.getInt16(2, true) / config.accelInt16Scale;
  const azLE = view.getInt16(4, true) / config.accelInt16Scale;
  const normLE = Math.hypot(axLE, ayLE, azLE);

  const axBE = view.getInt16(0, false) / config.accelInt16Scale;
  const ayBE = view.getInt16(2, false) / config.accelInt16Scale;
  const azBE = view.getInt16(4, false) / config.accelInt16Scale;
  const normBE = Math.hypot(axBE, ayBE, azBE);

  const isBEBetter = Math.abs(normBE - 1.0) < Math.abs(normLE - 1.0) && normBE > 0.5 && normBE < 2.0;

  if (isBEBetter) {
    return {
      sourceType: 'notification',
      uuid: '',
      timestamp: Date.now(),
      format: 'int16x3-be',
      ax: axBE, ay: ayBE, az: azBE,
      gx: 0, gy: 0, gz: 0,
      rawAx: axBE, rawAy: ayBE, rawAz: azBE,
      rawGx: 0, rawGy: 0, rawGz: 0,
      norm: normBE,
      rawRoll: 0, rawPitch: 0, rawYaw: 0,
      isQuaternion: false,
      quaternion: null,
      hex: ''
    };
  }

  return {
    sourceType: 'notification',
    uuid: '',
    timestamp: Date.now(),
    format: 'int16x3',
    ax: axLE, ay: ayLE, az: azLE,
    gx: 0, gy: 0, gz: 0,
    rawAx: axLE, rawAy: ayLE, rawAz: azLE,
    rawGx: 0, rawGy: 0, rawGz: 0,
    norm: normLE,
    rawRoll: 0, rawPitch: 0, rawYaw: 0,
    isQuaternion: false,
    quaternion: null,
    hex: ''
  };
}

function parseFallback(bytes: readonly number[]): ParsedIMUMeasurement {
  const b0 = bytes[0] ?? 127;
  const b1 = bytes[1] ?? 127;
  const b2 = bytes[2] ?? 127;

  const ax = (b0 - 127) / 127;
  const ay = (b1 - 127) / 127;
  const az = (b2 - 127) / 127;

  return {
    sourceType: 'notification',
    uuid: '',
    timestamp: Date.now(),
    format: 'fallback',
    ax, ay, az,
    gx: 0, gy: 0, gz: 0,
    rawAx: ax, rawAy: ay, rawAz: az,
    rawGx: 0, rawGy: 0, rawGz: 0,
    norm: Math.hypot(ax, ay, az) || 1.0,
    rawRoll: 0, rawPitch: 0, rawYaw: 0,
    isQuaternion: false,
    quaternion: null,
    hex: bytes.map(b => b.toString(16).padStart(2, '0')).join(' ')
  };
}

// ============================================================================
// API Publique
// ============================================================================

export interface ParseOptions {
  config?: Partial<IMUFilterConfig>;
}

export interface ParseResult extends ParsedIMUMeasurement {
  // Champs ajoutés par parseRawPayload
  roll?: number;
  pitch?: number;
  yaw?: number;
}

/**
 * Parse un payload brut vers mesure IMU structurée
 * @param bytes Octets reçus
 * @param options Configuration optionnelle
 * @returns Mesure parsée avec format détecté
 */
export function parseRawPayload(bytes: readonly number[], options: ParseOptions = {}): ParseResult {
  if (!bytes || bytes.length === 0) {
    return parseFallback([]);
  }

  const config = { ...DEFAULT_IMU_FILTER_CONFIG, ...options.config };
  const length = bytes.length;
  const buffer = Uint8Array.from(bytes).buffer;
  const view = new DataView(buffer);

  // 1. ASCII (CSV)
  const asciiResult = tryParseAscii(bytes);
  if (asciiResult) return asciiResult;

  // 2. Float32x6 (24 octets)
  if (length >= 24) {
    const f6 = tryParseFloat32x6(view, length);
    if (f6) return f6;
  }

  // 3. Quaternion Float32x4 (16 octets)
  if (length === 16) {
    const q4 = tryParseFloat32x4Quaternion(view, length);
    if (q4) return q4;
  }

  // 4. 12+ octets: Float32x3 vs Int16x6
  if (length >= 12) {
    const f3 = tryParseFloat32x3(view, length);
    const i6 = tryParseInt16x6(view, length, config);

    // Si f3 valide, vérifier si plus vraisemblable que int16x6
    if (f3 && (!i6 || Math.abs(f3.norm - 1.0) < Math.abs(i6.norm - 1.0) || Math.abs(i6.gx) > 50 || Math.abs(i6.gy) > 50)) {
      return f3;
    }
    if (i6) return i6;
    if (f3) return f3;
  }

  // 5. 6+ octets: Int16x3
  if (length >= 6) {
    const i3 = tryParseInt16x3(view, length, config);
    if (i3) return i3;
  }

  // 6. Fallback
  return parseFallback(bytes);
}

/**
 * Parse une mesure BLE brute complète
 * @param measurement Mesure brute avec uuid, type, bytes, timestamp
 * @param options Configuration optionnelle
 * @returns Mesure IMU complète avec angles Euler
 */
export function parseImuMeasurement(
  measurement: RawBLEMeasurement,
  options: ParseOptions = {}
): ParsedIMUMeasurement & { roll: number; pitch: number; yaw: number } {
  // Déjà parsé ?
  if (measurement && typeof measurement === 'object' && 'roll' in measurement && 'ax' in measurement) {
    return measurement as any;
  }

  const bytes = measurement?.bytes ?? [];
  const parsed = parseRawPayload(bytes, options);

  // Calculer Euler si pas quaternion
  let roll = parsed.rawRoll;
  let pitch = parsed.rawPitch;
  let yaw = parsed.rawYaw ?? 0;

  if (typeof roll !== 'number' || typeof pitch !== 'number') {
    const denomRoll = parsed.az || 1e-6;
    const denomPitch = Math.hypot(parsed.ay, parsed.az) || 1e-6;

    roll = Math.atan2(parsed.ay, denomRoll) * RAD_TO_DEG;
    pitch = Math.atan2(-parsed.ax, denomPitch) * RAD_TO_DEG;
  }

  return {
    ...parsed,
    sourceType: measurement.type,
    uuid: measurement.uuid,
    timestamp: measurement.timestamp,
    hex: measurement.hex || parsed.hex,
    roll,
    pitch,
    yaw,
    rawRoll: roll,
    rawPitch: pitch,
    rawYaw: yaw
  };
}

// ============================================================================
// Utilitaires Quaternion (pour filtre)
// ============================================================================

export function quatNormalize(q: Quaternion): Quaternion {
  const n = Math.hypot(q.w, q.x, q.y, q.z) || 1;
  return { w: q.w / n, x: q.x / n, y: q.y / n, z: q.z / n };
}

export function quatMultiply(a: Quaternion, b: Quaternion): Quaternion {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w
  };
}

export function quatConjugate(q: Quaternion): Quaternion {
  return { w: q.w, x: -q.x, y: -q.y, z: -q.z };
}

export function quatSlerp(a: Quaternion, b: Quaternion, t: number): Quaternion {
  let dot = a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z;
  let bw = b.w, bx = b.x, by = b.y, bz = b.z;
  if (dot < 0) {
    bw = -bw; bx = -bx; by = -by; bz = -bz;
    dot = -dot;
  }
  if (dot > 0.9995) {
    return quatNormalize({
      w: a.w + t * (bw - a.w),
      x: a.x + t * (bx - a.x),
      y: a.y + t * (by - a.y),
      z: a.z + t * (bz - a.z)
    });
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

export function quatFromAccelVector(ax: number, ay: number, az: number): Quaternion {
  const norm = Math.hypot(ax, ay, az);
  if (norm < 0.001) return { w: 1, x: 0, y: 0, z: 0 };
  const nx = ax / norm;
  const ny = ay / norm;
  const nz = az / norm;

  if (nz < -0.9999) {
    return { w: 0, x: 1, y: 0, z: 0 };
  }
  const w = 1.0 + nz;
  const x = -ny;
  const y = nx;
  const z = 0;
  return quatNormalize({ w, x, y, z });
}

export function quatToEuler(q: Quaternion): { roll: number; pitch: number; yaw: number } {
  const { w, x, y, z } = q;
  const sinr_cosp = 2 * (w * x + y * z);
  const cosr_cosp = 1 - 2 * (x * x + y * y);
  const roll = Math.atan2(sinr_cosp, cosr_cosp) * RAD_TO_DEG;

  const sinp = 2 * (w * y - z * x);
  const pitch = (Math.abs(sinp) >= 1 ? Math.sign(sinp) * 90 : Math.asin(sinp)) * RAD_TO_DEG;

  const siny_cosp = 2 * (w * z + x * y);
  const cosy_cosp = 1 - 2 * (y * y + z * z);
  const yaw = Math.atan2(siny_cosp, cosy_cosp) * RAD_TO_DEG;

  return { roll, pitch, yaw };
}

export function quatToCSSMatrix3d(q: Quaternion): string {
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

  return `matrix3d(${m00},${m10},${m20},0, ${m01},${m11},${m21},0, ${m02},${m12},${m22},0, 0,0,0,1)`;
}