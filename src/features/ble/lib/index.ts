/**
 * Lib Layer - Traitement Signal IMU
 * Exports publics pour parsing et filtrage
 */

export {
  parseRawPayload,
  parseImuMeasurement,
  quatNormalize,
  quatMultiply,
  quatConjugate,
  quatSlerp,
  quatFromAccelVector,
  quatToEuler,
  quatToCSSMatrix3d,
  type ParseOptions,
  type ParseResult
} from './parse-imu-measurement';

export {
  createImuSignalFilter,
  type IMUSignalFilter
} from './imu-signal-filter';

// Types réexportés
export type {
  ParsedIMUMeasurement,
  FilteredIMUData,
  IMUFormat,
  IMUSourceType,
  Quaternion,
  IMUFilterConfig,
  CalibrationState,
  TareResult,
  IMUHistoryPoint,
  IMUVisualizationConfig,
  QuaternionOps
} from '../../../shared/types/imu';