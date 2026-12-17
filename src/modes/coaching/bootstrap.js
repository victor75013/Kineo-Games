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
import { createRehabSelection } from './ui/RehabSelection.js';
import { createDojoCat } from './ui/DojoCat.js';
import { registerCoachingInput } from './input/CoachingInput.js';
import { getDojoAudio } from './audio/DojoAudio.js';

export function createCoachingMode({ scene, camera, pauseScreen, getOrientation, emgConnection, onHome }) {
  const coachingLights = setupCoachingLights(scene);
  const coachingScreen = createCoachingScreen();
  const completeScreen = createCoachingCompleteScreen();
  const entry = document.getElementById('coaching-entry');
  createDojoCat(entry.querySelector('.coaching-entry-stage'));
  const workoutButton = document.getElementById('coaching-entry-workout');
  const freeButton = document.getElementById('coaching-entry-free');
  const pauseButton = document.getElementById('pause-btn');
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

  const rehabSelection = createRehabSelection(getOrientation, emgConnection);

  const entryHome = document.getElementById('coaching-entry-home');
  entryHome.addEventListener('click', onHome);
  // Les panneaux sont modaux : chacun reçoit sa copie du bouton Accueil,
  // au même endroit, pour qu'il reste cliquable.
  for (const dialog of document.querySelectorAll('.coaching-rehab-dialog')) {
    const copy = entryHome.cloneNode(true);
    copy.removeAttribute('id');
    copy.classList.add('coaching-dialog-home');
    copy.addEventListener('click', onHome);
    dialog.append(copy);
  }
  workoutButton.addEventListener('click', () => rehabSelection.show(workoutButton));
  freeButton.addEventListener('click', () => rehabSelection.show(freeButton, { freeChoice: true }));
  entry.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.repeat) return;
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
    entry.hidden = false;
    getDojoAudio().startMusic();
    workoutButton.focus();
  }

  function stop() {
    entry.hidden = true;
    getDojoAudio().stopMusic();
    rehabSelection.hide();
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

