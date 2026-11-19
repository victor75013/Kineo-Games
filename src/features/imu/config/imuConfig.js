/* --------------------------------------------------
   Fichier : src/features/imu/config/imuConfig.js
   Rôle    : Constantes et paramètres de filtrage du signal IMU
   Qui le modifie : Développeur IMU / Signal Processing
-------------------------------------------------- */

export const IMU_CONFIG = {
  // Facteurs d'échelle pour entiers 16 bits
  accelInt16Scale: 16384, // Plage standard +/- 2g (16384 LSB/g)
  gyroInt16Scale: 131,    // Plage standard +/- 250 deg/s (131 LSB / (deg/s))
  gravityMps2: 9.80665,   // Gravité terrestre standard (m/s^2)

  // Seuils de détection d'immobilité (stationnaire vs mouvement)
  restAccelDeltaThreshold: 0.065, // Seuil de variation d'accélération (en g) adapté au bruit MEMS
  restGyroThreshold: 3.5,         // Seuil de vitesse angulaire (en deg/s)
  restHoldDurationMs: 180,        // Temps minimum avant validation de l'état stationnaire

  // Coefficients de lissage exponentiel (EMA : 0 = aucun lissage, 1 = figé)
  alphaRestAccel: 0.92,   // Lissage fort à l'arrêt pour éliminer tout tremblement
  alphaMotionAccel: 0.35, // Lissage réactif en mouvement pour supprimer la latence
  alphaRestGyro: 0.92,
  alphaMotionGyro: 0.35,

  // Filtre Madgwick AHRS
  madgwickBeta: 0.04, // Coefficient de correction accéléromètre
                      // 0.01 = très réactif gyro, 0.1 = forte correction accel

  // Zone morte (Deadband / hystérésis pour verrouiller les micro-fluctuations à l'arrêt)
  deadbandRestAngleDeg: 0.25,   // En degrés à l'arrêt
  deadbandMotionAngleDeg: 0.0,  // En degrés en mouvement (désactivé = réactif)
  deadbandAccelG: 0.008,        // En g à l'arrêt

  // Visualisation & Historique
  maxGraphPoints: 90,
  maxHistoryPoints: 100
};
