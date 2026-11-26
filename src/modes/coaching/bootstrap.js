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
import { drawMusclePreviews } from './ui/MusclePreviews.js';
import { registerCoachingInput } from './input/CoachingInput.js';

export function createCoachingMode({ scene, camera, pauseScreen, onHome }) {
  const coachingLights = setupCoachingLights(scene);
  const coachingScreen = createCoachingScreen();
  const completeScreen = createCoachingCompleteScreen();
  const muscleDialog = document.getElementById('coaching-muscle-dialog');
  const muscleButtons = muscleDialog.querySelectorAll('[data-muscle]');
  const pauseButton = document.getElementById('pause-btn');
  let previewsInitialized = false;
  let paused = false;

  const coachingLogic = createCoachingLogic({
    scene,
    coachingScreen,
    completeScreen,
    onHome: () => {
      coachingLights.disable();
      onHome();
    }
  });

  const canInteract = () => !paused && coachingLogic.isActive();
  const syncPauseButton = () => {
    pauseButton.style.display = canInteract() ? 'block' : 'none';
  };
  const releaseInput = registerCoachingInput(coachingLogic, canInteract, syncPauseButton);

  for (const button of muscleButtons) {
    button.addEventListener('click', () => {
      muscleDialog.close();
      coachingLogic.start(button.textContent.trim());
      syncPauseButton();
      if (document.hidden || !document.hasFocus()) pause();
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
    if (!previewsInitialized) {
      previewsInitialized = true;
      drawMusclePreviews(muscleButtons);
    }
  }

  function stop() {
    if (muscleDialog.open) muscleDialog.close();
    coachingLights.disable();
    coachingLogic.stop();
    releaseInput();
    if (paused) pauseScreen.hide();
    paused = false;
  }

  function pause() {
    if (!canInteract()) return;
    paused = true;
    pauseButton.style.display = 'none';
    pauseScreen.show({ onResume: resume, onHome });
  }

  function resume() {
    paused = false;
    pauseScreen.hide();
    releaseInput();
    syncPauseButton();
  }

  function update(dt) {
    if (paused) return;
    if (coachingLogic.isPlaying()) {
      coachingLogic.update(dt);
    }
    setupCoachingCamera(camera);
  }

  return {
    activate,
    start,
    stop,
    pause,
    update,
    isPlaying: () => !paused && coachingLogic.isPlaying(),
    isActive: () => coachingLogic.isActive()
  };
}

