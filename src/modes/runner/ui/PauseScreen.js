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
      overlay.innerHTML = `<section class="runner-pause-card" role="dialog" aria-labelledby="runner-pause-title">
        <header class="runner-pause-heading">
          <span class="runner-pause-mark" aria-hidden="true"><span class="pause-icon"></span></span>
          <h1 id="runner-pause-title">${RUNNER_TEXTS.pause.title}</h1>
        </header>
        <div class="runner-pause-actions">
          <button id="resume-btn" type="button">${RUNNER_TEXTS.pause.resume}</button>
          <button id="pause-replay-btn" type="button">${RUNNER_TEXTS.pause.replay}</button>
          <button id="pause-home-btn" type="button">${RUNNER_TEXTS.pause.home}</button>
        </div>
      </section>`;
      overlay.classList.add('runner-pause-overlay');
      overlay.style.display = 'flex';
      const resume = document.getElementById('resume-btn');
      resume.onclick = () => {
        onResume();
        document.getElementById('pause-btn').focus({ preventScroll: true });
      };
      document.getElementById('pause-replay-btn').onclick = onRestart;
      document.getElementById('pause-home-btn').onclick = onHome;
      resume.focus({ preventScroll: true });
    },
    hide() {
      overlay.style.display = 'none';
      overlay.classList.remove('runner-pause-overlay');
    }
  };
}

