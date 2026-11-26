/* --------------------------------------------------
   Fichier : src/ui/screens/HomeScreen.js
   Rôle    : Écran d'accueil et choix d'un mode de jeu
-------------------------------------------------- */

import { COMMON_TEXTS } from '../../../content/common/texts.js';
import { setupCreditsScreen } from './CreditsScreen.js';

async function changeScene(update) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }

  if (document.startViewTransition) {
    await document.startViewTransition(update).finished;
    return;
  }

  const curtain = document.getElementById('scene-transition');
  curtain.hidden = false;
  const cover = curtain.animate({ opacity: [0, 1] }, { duration: 150, fill: 'forwards' });
  try {
    await cover.finished;
    update();
    await curtain.animate({ opacity: [1, 0] }, { duration: 220, easing: 'ease-out' }).finished;
  } finally {
    curtain.hidden = true;
    cover.cancel();
  }
}

export function createHomeScreen() {
  const homeScreen = document.getElementById('home-screen');
  const menu = homeScreen.querySelector('.home-mode-picker');
  const creditsDialog = document.getElementById('home-credits-dialog');
  const runnerButton = document.getElementById('runner-btn');
  const coachingButton = document.getElementById('coaching-btn');
  const deviceButton = document.getElementById('home-device-btn');
  const deviceStatus = document.getElementById('home-device-status');
  const deviceScreen = document.getElementById('home-device-screen');
  const deviceDetails = document.getElementById('home-device-details');
  const deviceBack = document.getElementById('home-device-back');
  const helpButton = document.getElementById('home-help-btn');
  const helpScreen = document.getElementById('home-help-screen');
  const helpBack = document.getElementById('home-help-back');
  const pauseButton = document.getElementById('pause-btn');
  const coachingUi = document.getElementById('coaching-ui');
  const hudElement = document.getElementById('hud');
  let transitioning = false;

  runnerButton.querySelector('.home-action-label').textContent = COMMON_TEXTS.home.runnerButton;
  coachingButton.querySelector('.home-action-label').textContent = COMMON_TEXTS.home.coachingButton;
  setupCreditsScreen(creditsDialog, document.getElementById('home-credits-btn'));

  function updateDeviceStatus() {
    let gamepad;
    let instructions = 'Branche une manette USB ou associe-la en Bluetooth dans les réglages de ton appareil, puis appuie sur un de ses boutons.';
    try {
      const gamepads = navigator.getGamepads?.();
      if (gamepads) gamepad = Array.from(gamepads).find(candidate => candidate?.connected);
      else instructions = 'La détection des manettes est indisponible dans ce navigateur.';
    } catch {
      instructions = 'La détection des manettes est indisponible sur cette page.';
    }

    deviceButton.toggleAttribute('data-connected', Boolean(gamepad));
    const status = gamepad ? 'Appareil connecté' : 'Appareil non connecté';
    const details = gamepad ? `Manette détectée — ${gamepad.id || 'Manette de jeu'}` : instructions;
    if (deviceStatus.textContent !== status) deviceStatus.textContent = status;
    if (deviceDetails.textContent !== details) deviceDetails.textContent = details;
  }

  window.addEventListener('gamepadconnected', updateDeviceStatus);
  window.addEventListener('gamepaddisconnected', updateDeviceStatus);
  window.addEventListener('focus', updateDeviceStatus);

  function select(button, update) {
    return async () => {
      if (transitioning) return;
      transitioning = true;
      button.setAttribute('data-selected', '');
      try {
        await changeScene(update);
      } finally {
        button.removeAttribute('data-selected');
        transitioning = false;
      }
    };
  }

  function bindPanel(button, screen, back, onOpen) {
    button.onclick = select(button, () => {
      onOpen?.();
      screen.hidden = false;
      menu.hidden = true;
      back.focus();
    });
    back.onclick = select(back, () => {
      menu.hidden = false;
      screen.hidden = true;
      button.focus();
    });
  }

  bindPanel(deviceButton, deviceScreen, deviceBack, updateDeviceStatus);
  bindPanel(helpButton, helpScreen, helpBack);

  return {
    show({ onRunnerStart, onCoachingStart }) {
      menu.hidden = false;
      deviceScreen.hidden = true;
      helpScreen.hidden = true;
      homeScreen.hidden = false;
      coachingUi.style.display = 'none';
      pauseButton.style.display = 'none';
      hudElement.style.display = 'none';
      updateDeviceStatus();

      runnerButton.onclick = select(runnerButton, onRunnerStart);
      coachingButton.onclick = select(coachingButton, onCoachingStart);
    },
    hide() {
      if (creditsDialog.open) creditsDialog.close();
      homeScreen.hidden = true;
    }
  };
}

