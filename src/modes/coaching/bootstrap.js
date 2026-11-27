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
import { getRunnerCharacter, RUNNER_CHARACTERS, saveRunnerCharacter } from '../runner/theme/wardrobe.js';

export function createCoachingMode({ scene, camera, pauseScreen, onHome }) {
  const coachingLights = setupCoachingLights(scene);
  const coachingScreen = createCoachingScreen();
  const completeScreen = createCoachingCompleteScreen();
  const entry = document.getElementById('coaching-entry');
  const choices = document.getElementById('coaching-entry-choices');
  const tutorial = document.getElementById('coaching-tutorial');
  const avatar = document.getElementById('coaching-entry-avatar');
  const avatarPicker = document.getElementById('coaching-avatar-picker');
  const avatarName = document.getElementById('coaching-avatar-name');
  const tutorialButton = document.getElementById('coaching-entry-tutorial');
  const workoutButton = document.getElementById('coaching-entry-workout');
  const muscleDialog = document.getElementById('coaching-muscle-dialog');
  const muscleButtons = muscleDialog.querySelectorAll('[data-muscle]');
  const pauseButton = document.getElementById('pause-btn');
  let paused = false;
  let musclePickerTrigger;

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
      entry.hidden = true;
      muscleDialog.close();
      activate();
      coachingLogic.start(button.querySelector('.coaching-muscle-label').textContent);
      syncPauseButton();
      if (document.hidden || !document.hasFocus()) pause();
    });
  }

  function closeMusclePicker() {
    muscleDialog.close();
    musclePickerTrigger.focus();
  }

  document.getElementById('coaching-muscle-cancel').addEventListener('click', closeMusclePicker);
  muscleDialog.addEventListener('cancel', event => {
    event.preventDefault();
    closeMusclePicker();
  });

  tutorialButton.addEventListener('click', () => {
    choices.hidden = true;
    avatarPicker.hidden = true;
    tutorial.hidden = false;
    document.getElementById('coaching-tutorial-title').focus();
  });

  function showChoices(focusTarget) {
    tutorial.hidden = true;
    avatarPicker.hidden = false;
    choices.hidden = false;
    focusTarget.focus();
  }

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
  document.getElementById('coaching-tutorial-back').addEventListener('click', () => showChoices(tutorialButton));
  workoutButton.addEventListener('click', openMusclePicker);
  document.getElementById('coaching-tutorial-start').addEventListener('click', openMusclePicker);
  entry.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.repeat) return;
    event.preventDefault();
    if (!tutorial.hidden) showChoices(tutorialButton);
    else onHome();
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
    showChoices(tutorialButton);
  }

  function openMusclePicker(event) {
    musclePickerTrigger = event.currentTarget;
    muscleDialog.showModal();
  }

  function stop() {
    entry.hidden = true;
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

