/* --------------------------------------------------
   Fichier : src/modes/runner/ui/GameOverScreen.js
   Rôle    : Écran de défaite et affichage du record
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { RUNNER_TEXTS } from '../texts/texts.js';

export function createGameOverScreen() {
  const overlay = document.getElementById('overlay');

  return {
    show({ onRestart, onHome }) {
      overlay.innerHTML = `<div class="overlay-actions" role="group" aria-label="${RUNNER_TEXTS.gameOver.title}">
          <button id="replay-btn" type="button">${RUNNER_TEXTS.gameOver.replay}</button>
          <button id="home-btn" type="button">${RUNNER_TEXTS.gameOver.home}</button>
        </div>`;
      overlay.classList.add('runner-end-overlay');
      overlay.style.display = 'flex';
      const replay = document.getElementById('replay-btn');
      replay.onclick = onRestart;
      document.getElementById('home-btn').onclick = onHome;
      replay.focus({ preventScroll: true });
    },
    hide() {
      overlay.style.display = 'none';
      overlay.classList.remove('runner-end-overlay');
    }
  };
}

