/* --------------------------------------------------
   Fichier : src/ui/screens/HomeScreen.js
   Rôle    : Écran d'accueil pour choisir le mode (Runner ou Coaching)
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { COMMON_TEXTS } from '../../../content/common/texts.js';
import { setupHomeCoachingArt } from './HomeCoachingArt.js';

function setRunnerTitle(button, title) {
  const [firstLine, ...remainingWords] = title.split(' ');
  const letters = Array.from(remainingWords.join(' '));
  const curve = document.createElement('span');
  curve.className = 'runner-title-curve';
  letters.forEach((character, index) => {
    const position = 2 * index / Math.max(1, letters.length - 1) - 1;
    const letter = document.createElement('span');
    letter.textContent = character === ' ' ? '\u00a0' : character;
    letter.style.setProperty('--letter-drop', `${.21 * (1 - position ** 2)}em`);
    letter.style.setProperty('--letter-angle', `${-9 * position}deg`);
    curve.append(letter);
  });
  button.setAttribute('aria-label', title);
  const label = button.querySelector('span');
  label.setAttribute('aria-hidden', 'true');
  label.replaceChildren(firstLine, curve);
}

export function createHomeScreen() {
  const homeScreen = document.getElementById('home-screen');
  setupHomeCoachingArt(homeScreen);
  const creditsDialog = document.getElementById('home-credits-dialog');
  const runnerButton = document.getElementById('runner-btn');
  const coachingButton = document.getElementById('coaching-btn');
  const pauseButton = document.getElementById('pause-btn');
  const coachingUi = document.getElementById('coaching-ui');
  const hudElement = document.getElementById('hud');

  setRunnerTitle(runnerButton, COMMON_TEXTS.home.runnerButton);
  coachingButton.querySelector('.coaching-title').textContent = COMMON_TEXTS.home.coachingButton;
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

