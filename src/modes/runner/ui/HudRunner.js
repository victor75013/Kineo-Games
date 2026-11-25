/* --------------------------------------------------
   Fichier : src/modes/runner/ui/HudRunner.js
   Rôle    : Affichage tête haute (score en mètres)
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { RUNNER_TEXTS } from '../texts/texts.js';

export function createHudRunner() {
  const hudElement = document.getElementById('hud');
  const goldElement = document.getElementById('runner-gold');
  const goldCount = document.getElementById('runner-gold-count');

  return {
    showScore(score, gold) {
      hudElement.textContent = RUNNER_TEXTS.score(score);
      const count = String(gold);
      if (goldCount.textContent !== count) goldCount.textContent = count;
    },
    setVisible(visible) {
      hudElement.style.display = visible ? 'block' : 'none';
      goldElement.hidden = !visible;
    }
  };
}

