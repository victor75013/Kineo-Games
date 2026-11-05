/* --------------------------------------------------
   Fichier : src/modes/coaching/config/config.js
   Rôle    : Paramètres de gameplay du mode Coaching
   Qui le modifie : Game Designer Coaching
-------------------------------------------------- */

export const COACHING_CONFIG = {
  totalRepetitions: 10,
  holdDuration: 5,
  repetitionBreak: 3,

  // Tremblements lors du maintien
  shakeFrequencyX: 42,
  shakeFrequencyY: 37,
  shakeAmplitudeX: 0.035,
  shakeAmplitudeY: 0.025,

  // Position et dimensions du personnage
  character: {
    initialPosition: [0, 0, -1.5],
    bodyDimensions: [1.3, 2.2, 0.9],
    bodyPositionY: 1.1,
    headRadius: 0.52,
    headSegments: 24,
    headPositionY: 2.65
  }
};

