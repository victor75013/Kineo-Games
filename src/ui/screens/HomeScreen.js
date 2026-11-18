/* --------------------------------------------------
   Fichier : src/ui/screens/HomeScreen.js
   Rôle    : Écran d'accueil pour choisir le mode (Runner ou Coaching)
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { COMMON_TEXTS } from '../../../content/common/texts.js';

export function createHomeScreen() {
  const homeScreen = document.getElementById('home-screen');
  const creditsDialog = document.getElementById('home-credits-dialog');
  const runnerButton = document.getElementById('runner-btn');
  const coachingButton = document.getElementById('coaching-btn');
  const pauseButton = document.getElementById('pause-btn');
  const coachingUi = document.getElementById('coaching-ui');
  const hudElement = document.getElementById('hud');

  document.getElementById('home-title').textContent = COMMON_TEXTS.pageTitle;
  document.getElementById('home-mode-title').textContent = COMMON_TEXTS.home.modeTitle;
  runnerButton.textContent = COMMON_TEXTS.home.runnerButton;
  coachingButton.textContent = COMMON_TEXTS.home.coachingButton;
  document.getElementById('home-credits-btn').onclick = () => creditsDialog.showModal();

  return {
    show({ onRunnerStart, onCoachingStart }) {
      homeScreen.hidden = false;
      coachingUi.style.display = 'none';
      pauseButton.style.display = 'none';
      hudElement.style.display = 'none';

      runnerButton.onclick = onRunnerStart;
      coachingButton.onclick = onCoachingStart;
    },
    hide() {
      if (creditsDialog.open) creditsDialog.close();
      homeScreen.hidden = true;
    }
  };
}

