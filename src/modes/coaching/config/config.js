/* --------------------------------------------------
   Fichier : src/modes/coaching/config/config.js
   Rôle    : Paramètres de gameplay du mode Coaching
   Qui le modifie : Game Designer Coaching
-------------------------------------------------- */

export const COACHING_CONFIG = {
  totalRepetitions: 10,
  holdDuration: 3,

  // Tremblements lors du maintien
  shakeFrequencyX: 42,
  shakeFrequencyY: 37,
  shakeAmplitudeX: 0.035,
  shakeAmplitudeY: 0.025,

  // Position et dimensions du personnage
  character: {
    initialPosition: [0, 0, -1.5],
    spriteSize: 3.35,
    feetBaseline: .965
  }
};

