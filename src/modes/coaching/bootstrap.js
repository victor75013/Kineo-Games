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
import { registerCoachingInput } from './input/CoachingInput.js';
import { getRunnerCharacter, RUNNER_CHARACTERS, saveRunnerCharacter } from '../runner/theme/wardrobe.js';

export function createCoachingMode({ scene, camera, pauseScreen, getOrientation, onHome }) {
  const coachingLights = setupCoachingLights(scene);
  const coachingScreen = createCoachingScreen();
  const completeScreen = createCoachingCompleteScreen();
  const entry = document.getElementById('coaching-entry');
  const avatar = document.getElementById('coaching-entry-avatar');
  const avatarPicker = document.getElementById('coaching-avatar-picker');
  const avatarName = document.getElementById('coaching-avatar-name');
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

  const rehabSelection = createRehabSelection(getOrientation, muscle => {
    entry.hidden = true;
    activate();
    coachingLogic.start(muscle);
    syncPauseButton();
    if (document.hidden || !document.hasFocus()) pause();
  });

  function updateAvatar() {
    const index = getRunnerCharacter();
    avatar.style.backgroundPosition = `${(index % 2) * 100}% ${Math.floor(index / 2) * 100}%`;
    avatarName.textContent = RUNNER_CHARACTERS[index].name;
  }

  function cycleAvatar(step) {
    const count = RUNNER_CHARACTERS.length;
    saveRunnerCharacter((getRunnerCharacter() + step + count) % count);
    updateAvatar();
  }

  document.getElementById('coaching-avatar-prev').addEventListener('click', () => cycleAvatar(-1));
  document.getElementById('coaching-avatar-next').addEventListener('click', () => cycleAvatar(1));
  avatarPicker.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    cycleAvatar(event.key === 'ArrowLeft' ? -1 : 1);
  });
  document.getElementById('coaching-entry-home').addEventListener('click', onHome);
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
    updateAvatar();
    entry.hidden = false;
    workoutButton.focus();
  }

  function stop() {
    entry.hidden = true;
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

