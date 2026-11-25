/* --------------------------------------------------
   Fichier : src/modes/runner/ui/GameOverScreen.js
   Rôle    : Écran de défaite et affichage du record
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { RUNNER_TEXTS } from '../texts/texts.js';

export function createGameOverScreen() {
  const overlay = document.getElementById('overlay');

  return {
    show({ score, gold, bestScore, onRestart, onHome }) {
      overlay.innerHTML = `<h1>${RUNNER_TEXTS.gameOver.title}</h1>
        <p>${RUNNER_TEXTS.gameOver.score(score)}</p><p>${RUNNER_TEXTS.gameOver.record(bestScore)}</p>
        <p>${RUNNER_TEXTS.gold(gold)}</p>
        <div class="overlay-actions">
          <button id="replay-btn">${RUNNER_TEXTS.gameOver.replay}</button>
          <button id="home-btn">${RUNNER_TEXTS.gameOver.home}</button>
        </div>`;
      overlay.style.display = 'flex';
      document.getElementById('replay-btn').onclick = onRestart;
      document.getElementById('home-btn').onclick = onHome;
    },
    hide() {
      overlay.style.display = 'none';
    }
  };
}

