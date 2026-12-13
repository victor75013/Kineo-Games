/* --------------------------------------------------
   Fichier : src/features/imu/config/imuConfig.js
   Rôle    : Constantes et paramètres de filtrage du signal IMU
   Qui le modifie : Développeur IMU / Signal Processing
-------------------------------------------------- */

export const IMU_CONFIG = {
  // Facteurs d'échelle pour entiers 16 bits (Arduino_BMI270_BMM150 v1.2.4 : ±4g, ±2000 deg/s)
  accelInt16Scale: 8192,  // Plage ±4g (8192 LSB/g)
  gyroInt16Scale: 16.384, // Plage ±2000 deg/s (16.384 LSB / (deg/s))
  gravityMps2: 9.80665,   // Gravité terrestre standard (m/s^2)

  // Seuils de détection d'immobilité (stationnaire vs mouvement)
  restAccelDeltaThreshold: 0.065, // Seuil de variation d'accélération (en g) adapté au bruit MEMS
  restGyroThreshold: 3.5,         // Seuil de vitesse angulaire (en deg/s)
  restHoldDurationMs: 180,        // Temps minimum avant validation de l'état stationnaire

  // Coefficients de lissage exponentiel (EMA : 0 = aucun lissage, 1 = figé)
  alphaRestAccel: 0.75,   // Lissage stable à l'arrêt
  alphaMotionAccel: 0.35, // Lissage réactif en mouvement pour supprimer la latence
  alphaRestGyro: 0.75,
  alphaMotionGyro: 0.35,

  // Filtre Madgwick AHRS
  madgwickBetaMotion: 0.01,
  madgwickBetaRest: 0.08,
  madgwickAdaptiveRestEnabled: true,
  madgwickBetaRestMax: 0.20,
  madgwickThetaCDeg: 10,
  madgwickAdaptiveMaxDtMs: 20, // Deux périodes nominales à 100 Hz.

  // Zone morte (Deadband / hystérésis pour verrouiller les micro-fluctuations à l'arrêt)
  deadbandRestAngleDeg: 0.25,   // En degrés à l'arrêt
  deadbandMotionAngleDeg: 0.0,  // En degrés en mouvement (désactivé = réactif)
  deadbandAccelG: 0.008,        // En g à l'arrêt

  // Diagnostic magnétique (LOT B1)
  magEnabled: true,
  magStaleThresholdMs: 500,
  magFusionMaxAgeMs: 200, // Provisoire, à ajuster selon la gigue observée.
  magNormMin: 20,
  magNormMax: 70,
  magHardIron: [0, 0, 0],
  magSoftIron: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1]
  ],
  magAxisOrder: [0, 1, 2],
  magAxisSign: [1, 1, 1],

  // Visualisation & Historique
  maxGraphPoints: 90,
  maxHistoryPoints: 100
};
