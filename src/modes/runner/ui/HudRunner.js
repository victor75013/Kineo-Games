/* --------------------------------------------------
   Fichier : src/modes/runner/ui/HudRunner.js
   Rôle    : Affichage tête haute (score en mètres)
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { RUNNER_TEXTS } from '../texts/texts.js';
import { calculateRunnerScore } from '../logic/RunnerScore.js';

export function createHudRunner() {
  const hudElement = document.getElementById('hud');
  const goldElement = document.getElementById('runner-gold');
  const goldCount = document.getElementById('runner-gold-count');

  return {
    showScore(distance, gold) {
      hudElement.textContent = RUNNER_TEXTS.score(calculateRunnerScore(distance, gold), distance);
      const count = String(gold);
      if (goldCount.textContent !== count) goldCount.textContent = count;
    },
    setVisible(visible) {
      hudElement.style.display = visible ? 'block' : 'none';
      goldElement.hidden = !visible;
    }
  };
}

