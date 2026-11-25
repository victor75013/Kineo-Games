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

  runnerButton.querySelector('span').textContent = COMMON_TEXTS.home.runnerButton;
  coachingButton.querySelector('span').textContent = COMMON_TEXTS.home.coachingButton;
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
    async enterRunner(prepare, enter) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        prepare();
        return;
      }

      homeScreen.inert = true;
      homeScreen.classList.add('runner-intro');
      let approach;
      try {
        prepare(true);
        approach = homeScreen.animate([
          { transform: 'scale(1)' },
          { transform: 'scale(2.6)' }
        ], { duration: 720, easing: 'ease-in', fill: 'forwards' });
        await approach.finished;
        homeScreen.hidden = true;
        await enter();
      } finally {
        homeScreen.hidden = true;
        approach?.cancel();
        homeScreen.classList.remove('runner-intro');
        homeScreen.inert = false;
      }
    },
    hide() {
      if (creditsDialog.open) creditsDialog.close();
      homeScreen.hidden = true;
    }
  };
}

