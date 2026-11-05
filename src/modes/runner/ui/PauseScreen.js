/* --------------------------------------------------
   Fichier : src/modes/runner/ui/PauseScreen.js
   Rôle    : Écran de pause du Runner
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { RUNNER_TEXTS } from '../texts/texts.js';

export function createPauseScreen() {
  const overlay = document.getElementById('overlay');

  return {
    show({ onResume, onRestart, onHome }) {
      overlay.innerHTML = `<h1>${RUNNER_TEXTS.pause.title}</h1>
        <div class="overlay-actions pause-actions">
          <button id="resume-btn" type="button">${RUNNER_TEXTS.pause.resume}</button>
          <button id="pause-replay-btn" type="button">${RUNNER_TEXTS.pause.replay}</button>
          <button id="pause-home-btn" type="button">${RUNNER_TEXTS.pause.home}</button>
        </div>`;
      overlay.style.display = 'flex';
      document.getElementById('resume-btn').onclick = onResume;
      document.getElementById('pause-replay-btn').onclick = onRestart;
      document.getElementById('pause-home-btn').onclick = onHome;
    },
    hide() {
      overlay.style.display = 'none';
    }
  };
}

