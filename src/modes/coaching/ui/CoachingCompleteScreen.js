/* --------------------------------------------------
   Fichier : src/modes/coaching/ui/CoachingCompleteScreen.js
   Rôle    : Écran de félicitations à la fin de la séance de coaching
   Qui le modifie : Direction Artistique Interface Coaching
-------------------------------------------------- */

import { COACHING_TEXTS } from '../texts/texts.js';

export function createCoachingCompleteScreen() {
  const overlay = document.getElementById('overlay');

  return {
    show({ totalRepetitions, onHome }) {
      overlay.innerHTML = `<h1>${COACHING_TEXTS.complete.title}</h1>
        <p>${COACHING_TEXTS.complete.message(totalRepetitions)}</p>
        <button id="coaching-complete-home-btn" type="button">${COACHING_TEXTS.complete.homeButton}</button>`;
      overlay.style.display = 'flex';
      document.getElementById('coaching-complete-home-btn').onclick = onHome;
    },
    hide() {
      overlay.style.display = 'none';
    }
  };
}

