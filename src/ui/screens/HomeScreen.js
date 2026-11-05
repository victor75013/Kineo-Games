/* --------------------------------------------------
   Fichier : src/ui/screens/HomeScreen.js
   Rôle    : Écran d'accueil pour choisir le mode (Runner ou Coaching)
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { COMMON_TEXTS } from '../../../content/common/texts.js';

export function createHomeScreen() {
  const overlay = document.getElementById('overlay');
  const pauseButton = document.getElementById('pause-btn');
  const coachingUi = document.getElementById('coaching-ui');
  const hudElement = document.getElementById('hud');

  return {
    show({ onRunnerStart, onCoachingStart }) {
      overlay.innerHTML = `<h1>${COMMON_TEXTS.home.title}</h1>
        <div class="mode-actions">
          <button id="runner-btn" type="button">${COMMON_TEXTS.home.runnerButton}</button>
          <button id="coaching-btn" type="button">${COMMON_TEXTS.home.coachingButton}</button>
        </div>`;
      overlay.style.display = 'flex';
      coachingUi.style.display = 'none';
      pauseButton.style.display = 'none';
      hudElement.style.display = 'none';

      document.getElementById('runner-btn').onclick = onRunnerStart;
      document.getElementById('coaching-btn').onclick = onCoachingStart;
    },
    hide() {
      overlay.style.display = 'none';
    }
  };
}

