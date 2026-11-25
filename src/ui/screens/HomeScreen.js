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
    async enterRunner(onReveal) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        onReveal();
        return;
      }

      homeScreen.inert = true;
      homeScreen.classList.add('runner-intro');
      const approach = homeScreen.animate([
        { transform: 'scale(1)', opacity: 1 },
        { transform: 'scale(1.045)', opacity: 1 }
      ], { duration: 240, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' });
      let reveal;
      try {
        await approach.finished;
        onReveal();
        reveal = homeScreen.animate([
          { transform: 'scale(1.045)', opacity: 1, '--runner-reveal': '0%' },
          { transform: 'scale(1.11)', opacity: 1, '--runner-reveal': '72%', offset: 0.67 },
          { transform: 'scale(1.12)', opacity: 0, '--runner-reveal': '110%' }
        ], { duration: 760, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' });
        approach.cancel();
        await reveal.finished;
      } finally {
        homeScreen.hidden = true;
        approach.cancel();
        reveal?.cancel();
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

