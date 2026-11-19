/* --------------------------------------------------
   Fichier : content/common/texts.js
   Rôle    : Textes généraux partagés (titre, boutons globaux, accueil)
   Qui le modifie : Équipe Rédaction / Textes Communs
-------------------------------------------------- */

export const COMMON_TEXTS = {
  pageTitle: 'Endless Runner 3D & Coaching',

  hud: {
    fullscreenEnter: 'Plein écran',
    fullscreenExit: 'Quitter le plein écran',
    fullscreenUnavailable: 'Plein écran indisponible',
    pauseButton: 'Pause'
  },

  home: {
    title: 'CHOISIS TON MODE',
    runnerButton: 'Endless Runner',
    coachingButton: 'Coaching contraction',
    imuConnectButton: 'Connecter IMU BLE',
    imuDisconnectButton: 'Deconnecter IMU BLE',
    imuConnectingButton: 'Connexion IMU...',
    imuIdle: 'IMU non connecte',
    imuConnecting: 'Connexion BLE en cours...',
    imuConnected: 'IMU connecte',
    imuUnsupported: 'Web Bluetooth indisponible sur ce navigateur',
    imuError: 'Erreur de connexion',
    imuScanTitle: 'Recherche IMU BLE',
    imuScanningIdle: 'Attente de lancement du scan BLE',
    imuVisualizerButton: 'Ouvrir visualisation IMU'
  },

  imuDebug: {
    title: 'Visualisation IMU',
    closeButton: 'Fermer',
    calibrateButton: 'Calibrer le zéro',
    boardTitle: 'Carte IMU',
    accelTitle: 'Acceleration',
    gyroTitle: 'Vitesse angulaire',
    statusLabel: 'Etat',
    sourceLabel: 'Source',
    payloadLabel: 'Payload',
    stabilityLabel: 'Stabilité',
    stableBadge: 'Stable (à l\'arrêt)',
    movingBadge: 'En mouvement',
    calibratedBadge: 'Zéro étalonné',
    rollLabel: 'Roll',
    pitchLabel: 'Pitch',
    yawLabel: 'Yaw',
    axLabel: 'ax',
    ayLabel: 'ay',
    azLabel: 'az',
    gxLabel: 'gx',
    gyLabel: 'gy',
    gzLabel: 'gz'
  }
};

