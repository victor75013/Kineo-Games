/**
 * Schéma de configuration validé (style Zod léger)
 * Validation runtime + types TypeScript inférés
 */

// ============================================================================
// Types de Base
// ============================================================================

/** Résultat de validation */
export interface ValidationResult<T> {
  readonly success: boolean;
  readonly data?: T;
  readonly errors?: readonly ValidationError[];
}

/** Erreur de validation */
export interface ValidationError {
  readonly path: string;
  readonly message: string;
  readonly code: string;
  readonly received?: unknown;
}

/** Schéma de base */
export interface Schema<T> {
  parse(value: unknown): T;
  safeParse(value: unknown): ValidationResult<T>;
  optional(): Schema<T | undefined>;
  nullable(): Schema<T | null>;
  default(def: T): Schema<T>;
  refine(fn: (v: T) => boolean, message: string): Schema<T>;
  transform<U>(fn: (v: T) => U): Schema<U>;
}

// ============================================================================
// Implémentation Schémas Primitifs
// ============================================================================

function createSchema<T>(
  validator: (v: unknown) => v is T,
  errorCode: string,
  errorMessage: string
): Schema<T> {
  const schema: Schema<T> = {
    parse(value: unknown): T {
      const result = schema.safeParse(value);
      if (!result.success) {
        throw new Error(`Validation failed: ${result.errors?.map(e => e.message).join(', ')}`);
      }
      return result.data!;
    },
    safeParse(value: unknown): ValidationResult<T> {
      if (validator(value)) {
        return { success: true, data: value };
      }
      return {
        success: false,
        errors: [{ path: '', message: errorMessage, code: errorCode, received: value }]
      };
    },
    optional(): Schema<T | undefined> {
      return createSchema(
        (v): v is T | undefined => v === undefined || validator(v),
        errorCode,
        errorMessage
      );
    },
    nullable(): Schema<T | null> {
      return createSchema(
        (v): v is T | null => v === null || validator(v),
        errorCode,
        errorMessage
      );
    },
    default(def: T): Schema<T> {
      return createSchema(
        (v): v is T => v === undefined ? true : validator(v),
        errorCode,
        errorMessage
      ).transform(v => v ?? def);
    },
    refine(fn: (v: T) => boolean, message: string): Schema<T> {
      return createSchema(
        (v): v is T => validator(v) && fn(v),
        'REFINE_FAILED',
        message
      );
    },
    transform<U>(fn: (v: T) => U): Schema<U> {
      return createSchema(
        (v): v is U => {
          const result = schema.safeParse(v);
          return result.success;
        },
        errorCode,
        errorMessage
      ) as Schema<U>;
    }
  };
  return schema;
}

// Primitifs
export const string = () => createSchema(
  (v): v is string => typeof v === 'string',
  'INVALID_STRING',
  'Expected string'
);

export const number = () => createSchema(
  (v): v is number => typeof v === 'number' && !Number.isNaN(v),
  'INVALID_NUMBER',
  'Expected number'
);

export const integer = () => number().refine(Number.isInteger, 'Expected integer');

export const boolean = () => createSchema(
  (v): v is boolean => typeof v === 'boolean',
  'INVALID_BOOLEAN',
  'Expected boolean'
);

export const array = <T>(itemSchema: Schema<T>) => createSchema(
  (v): v is T[] => Array.isArray(v) && v.every(item => itemSchema.safeParse(item).success),
  'INVALID_ARRAY',
  'Expected array'
);

export const object = <T extends Record<string, Schema<unknown>>>(shape: T) => {
  type Output = { [K in keyof T]: ReturnType<T[K]['parse']> };
  return createSchema(
    (v): v is Output => {
      if (typeof v !== 'object' || v === null) return false;
      const obj = v as Record<string, unknown>;
      return Object.keys(shape).every(key => {
        const value = obj[key];
        const schema = shape[key];
        return value !== undefined && schema && schema.safeParse(value).success;
      });
    },
    'INVALID_OBJECT',
    'Expected object'
  );
};

// ============================================================================
// Schémas Spécialisés BLE
// ============================================================================

import type { UUID, UUID16 } from '../types/ble.js';
import type { ScanConfig, ConnectionConfig } from '../types/ble.js';
import type { IMUFilterConfig } from '../types/imu.js';

/** Schéma UUID */
export const uuidSchema = string().refine(
  (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v),
  'Invalid UUID format'
);

/** Schéma UUID16 */
export const uuid16Schema = integer().refine(
  (v) => v >= 0 && v <= 0xffff,
  'UUID16 must be 0-65535'
);

/** Schéma ScanConfig */
export const scanConfigSchema = object({
  durationMs: integer().refine(v => v > 0 && v <= 60000, 'Duration must be 1-60000ms').default(6000),
  tickMs: integer().refine(v => v > 0 && v <= 5000, 'Tick must be 1-5000ms').default(300),
  useLEScan: boolean().default(true),
  fallbackToChooser: boolean().default(true),
  nameHints: array(string()).default(['imu', 'motion', 'sensor', 'gyro', 'accel', 'mpu', 'bno', 'lsm']),
  optionalServices: array(uuidSchema).default([
    '00001800-0000-1000-8000-00805f9b34fb',
    '00001801-0000-1000-8000-00805f9b34fb',
    '0000180a-0000-1000-8000-00805f9b34fb',
    '0000180f-0000-1000-8000-00805f9b34fb',
    '00001812-0000-1000-8000-00805f9b34fb',
    '00001816-0000-1000-8000-00805f9b34fb',
    '00001820-0000-1000-8000-00805f9b34fb',
    '00001843-0000-1000-8000-00805f9b34fb'
  ]),
  predefinedFilters: array(object({})).default([])
});

/** Schéma ConnectionConfig */
export const connectionConfigSchema = object({
  timeoutMs: integer().refine(v => v > 0 && v <= 60000, 'Timeout must be 1-60000ms').default(15000),
  mtu: integer().refine(v => v >= 23 && v <= 512, 'MTU must be 23-512').default(247),
  targetServiceUUID: uuidSchema.default('19b10000-e8f2-537e-4f6c-d104768a1214'),
  enableNotificationsByDefault: boolean().default(true),
  readInitialValues: boolean().default(true)
});

/** Schéma IMUFilterConfig */
export const imuFilterConfigSchema = object({
  accelInt16Scale: number().refine(v => v > 0, 'accelInt16Scale must be > 0').default(16384),
  gyroInt16Scale: number().refine(v => v > 0, 'gyroInt16Scale must be > 0').default(131),
  gravityMps2: number().refine(v => v > 0, 'gravityMps2 must be > 0').default(9.80665),
  restAccelDeltaThreshold: number().refine(v => v > 0, 'restAccelDeltaThreshold must be > 0').default(0.065),
  restGyroThreshold: number().refine(v => v > 0, 'restGyroThreshold must be > 0').default(3.5),
  restHoldDurationMs: integer().refine(v => v > 0, 'restHoldDurationMs must be > 0').default(180),
  alphaRestAccel: number().refine(v => v >= 0 && v <= 1, 'alphaRestAccel must be 0-1').default(0.92),
  alphaMotionAccel: number().refine(v => v >= 0 && v <= 1, 'alphaMotionAccel must be 0-1').default(0.35),
  alphaRestGyro: number().refine(v => v >= 0 && v <= 1, 'alphaRestGyro must be 0-1').default(0.92),
  alphaMotionGyro: number().refine(v => v >= 0 && v <= 1, 'alphaMotionGyro must be 0-1').default(0.35),
  madgwickBeta: number().refine(v => v > 0 && v < 1, 'madgwickBeta must be 0-1').default(0.04),
  deadbandRestAngleDeg: number().refine(v => v >= 0, 'deadbandRestAngleDeg must be >= 0').default(0.25),
  deadbandMotionAngleDeg: number().refine(v => v >= 0, 'deadbandMotionAngleDeg must be >= 0').default(0.0),
  deadbandAccelG: number().refine(v => v >= 0, 'deadbandAccelG must be >= 0').default(0.008),
  maxGraphPoints: integer().refine(v => v > 0, 'maxGraphPoints must be > 0').default(90),
  maxHistoryPoints: integer().refine(v => v > 0, 'maxHistoryPoints must be > 0').default(100)
});

/** Schéma ReconnectionPolicy */
export const reconnectionPolicySchema = object({
  enabled: boolean().default(true),
  maxAttempts: integer().refine(v => v > 0, 'maxAttempts must be > 0').default(5),
  baseDelayMs: integer().refine(v => v > 0, 'baseDelayMs must be > 0').default(1000),
  maxDelayMs: integer().refine(v => v > 0, 'maxDelayMs must be > 0').default(30000),
  backoffMultiplier: number().refine(v => v >= 1, 'backoffMultiplier must be >= 1').default(2),
  jitterFactor: number().refine(v => v >= 0 && v <= 1, 'jitterFactor must be 0-1').default(0.2),
  recoverableCodes: array(string()).default([
    'GATT_DISCONNECTED',
    'CONNECTION_FAILED',
    'CONNECTION_TIMEOUT',
    'SERVICE_DISCOVERY_FAILED'
  ]),
  shouldReconnect: createSchema(
    (v): v is ((error: unknown, attempt: number, context: unknown) => boolean) => typeof v === 'function',
    'INVALID_FUNCTION',
    'shouldReconnect must be a function'
  ).default(() => true)
});

// ============================================================================
// Configuration Globale Validée
// ============================================================================

/** Schéma configuration complète BLE */
export const bleConfigSchema = object({
  scan: scanConfigSchema,
  connection: connectionConfigSchema,
  reconnection: reconnectionPolicySchema,
  imuFilter: imuFilterConfigSchema
});

/** Type inféré de la config complète */
export type BLEConfig = ReturnType<typeof bleConfigSchema.parse>;

/** Config par défaut validée */
export const DEFAULT_BLE_CONFIG = bleConfigSchema.parse({});

/** Valide et normalise une config partielle */
export function validateBLEConfig(partial: Partial<BLEConfig>): ValidationResult<BLEConfig> {
  return bleConfigSchema.safeParse(partial);
}

/** Merge config utilisateur avec défauts (validation incluse) */
export function mergeBLEConfig(userConfig: Partial<BLEConfig>): BLEConfig {
  const result = validateBLEConfig(userConfig);
  if (!result.success || !result.data) {
    console.warn('[BLE Config] Validation failed, using defaults:', result.errors);
    return DEFAULT_BLE_CONFIG;
  }
  return result.data;
}