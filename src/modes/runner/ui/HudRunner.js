/* --------------------------------------------------
   Fichier : src/modes/runner/ui/HudRunner.js
   Rôle    : Affichage tête haute (score en mètres)
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { RUNNER_TEXTS } from '../texts/texts.js';

export function createHudRunner() {
  const hudElement = document.getElementById('hud');

  return {
    showScore(score) {
      hudElement.textContent = RUNNER_TEXTS.score(score);
    },
    setVisible(visible) {
      hudElement.style.display = visible ? 'block' : 'none';
    }
  };
}

