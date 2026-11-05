/* --------------------------------------------------
   Fichier : src/modes/coaching/ui/CoachingScreen.js
   Rôle    : Interface utilisateur active du mode Coaching (répétitions, consigne, jauge)
   Qui le modifie : Direction Artistique Interface Coaching
-------------------------------------------------- */

import { COACHING_TEXTS } from '../texts/texts.js';

export function createCoachingScreen() {
  const coachingUi = document.getElementById('coaching-ui');
  const coachingPhase = document.getElementById('coaching-phase');
  const coachingReps = document.getElementById('coaching-reps');
  const coachingGaugeFill = document.getElementById('coaching-gauge-fill');
  const coachingHomeButton = document.getElementById('coaching-home-btn');

  coachingHomeButton.textContent = COACHING_TEXTS.homeButton;

  return {
    show({ repetition, totalRepetitions, phase, progress, onHome }) {
      coachingUi.style.display = 'flex';
      coachingReps.textContent = COACHING_TEXTS.repetition(repetition, totalRepetitions);
      coachingPhase.textContent = phase;
      coachingGaugeFill.style.width = `${progress * 100}%`;
      coachingHomeButton.onclick = onHome;
    },

    update({ repetition, totalRepetitions, phase, progress }) {
      coachingReps.textContent = COACHING_TEXTS.repetition(repetition, totalRepetitions);
      coachingPhase.textContent = phase;
      coachingGaugeFill.style.width = `${progress * 100}%`;
    },

    hide() {
      coachingUi.style.display = 'none';
    }
  };
}

