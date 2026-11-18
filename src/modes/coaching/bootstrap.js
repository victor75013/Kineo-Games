/* --------------------------------------------------
   Fichier : src/modes/coaching/bootstrap.js
   Rôle    : Assemblage et initialisation autonome du mode Coaching
   Qui le modifie : Développeur Outils / Bootstrap Coaching
-------------------------------------------------- */

import * as THREE from '../../core/three.js';
import { COACHING_THEME } from './theme/theme.js';
import { setupCoachingLights } from './lights/lights.js';
import { setupCoachingCamera } from './camera/camera.js';
import { createCoachingLogic } from './logic/CoachingLogic.js';
import { createCoachingScreen } from './ui/CoachingScreen.js';
import { createCoachingCompleteScreen } from './ui/CoachingCompleteScreen.js';
import { registerCoachingInput } from './input/CoachingInput.js';

export function createCoachingMode({ scene, camera, onHome }) {
  const coachingLights = setupCoachingLights(scene);
  const coachingScreen = createCoachingScreen();
  const completeScreen = createCoachingCompleteScreen();
  const muscleDialog = document.getElementById('coaching-muscle-dialog');

  const coachingLogic = createCoachingLogic({
    scene,
    coachingScreen,
    completeScreen,
    onHome: () => {
      coachingLights.disable();
      onHome();
    }
  });

  registerCoachingInput(coachingLogic);

  for (const button of muscleDialog.querySelectorAll('[data-muscle]')) {
    button.addEventListener('click', () => {
      muscleDialog.close();
      coachingLogic.start(button.textContent);
    });
  }

  document.getElementById('coaching-muscle-cancel').addEventListener('click', onHome);
  muscleDialog.addEventListener('cancel', event => {
    event.preventDefault();
    onHome();
  });

  function activate() {
    coachingLights.enable();
    scene.background = new THREE.Color(COACHING_THEME.background);
    scene.fog = null;
    setupCoachingCamera(camera);
  }

  function start() {
    activate();
    muscleDialog.showModal();
  }

  function stop() {
    if (muscleDialog.open) muscleDialog.close();
    coachingLights.disable();
    coachingLogic.stop();
  }

  function update(dt) {
    if (coachingLogic.isPlaying()) {
      coachingLogic.update(dt);
    }
    setupCoachingCamera(camera);
  }

  return {
    activate,
    start,
    stop,
    update,
    isPlaying: () => coachingLogic.isPlaying(),
    isActive: () => coachingLogic.isActive()
  };
}

