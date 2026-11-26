/* --------------------------------------------------
   Fichier : src/ui/screens/HomeScreen.js
   Rôle    : Écran d'accueil et choix d'un mode de jeu
-------------------------------------------------- */

import { COMMON_TEXTS } from '../../../content/common/texts.js';
import { loadTopRunnerScores } from '../../core/storage.js';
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
  const scoresButton = document.getElementById('home-scores-btn');
  const scoresScreen = document.getElementById('home-scores-screen');
  const scoresBack = document.getElementById('home-scores-back');
  const scoresTable = document.getElementById('home-scores-table');
  const scoresEmpty = document.getElementById('home-scores-empty');
  const scoresBody = scoresTable.querySelector('tbody');
  const scoreNumber = new Intl.NumberFormat('fr-FR');
  const scoreDate = new Intl.DateTimeFormat('fr-FR');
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

  function select(button, action) {
    return async () => {
      if (transitioning) return;
      transitioning = true;
      button.setAttribute('data-selected', '');
      try {
        await action();
      } finally {
        button.removeAttribute('data-selected');
        transitioning = false;
      }
    };
  }

  function bindPanel(button, screen, back, onOpen) {
    button.onclick = select(button, () => changeScene(() => {
      onOpen?.();
      screen.hidden = false;
      menu.hidden = true;
      back.focus();
    }));
    back.onclick = select(back, () => changeScene(() => {
      menu.hidden = false;
      screen.hidden = true;
      button.focus();
    }));
  }

  bindPanel(deviceButton, deviceScreen, deviceBack, updateDeviceStatus);
  bindPanel(helpButton, helpScreen, helpBack);
  bindPanel(scoresButton, scoresScreen, scoresBack, () => {
    const results = loadTopRunnerScores();
    scoresEmpty.hidden = results.length > 0;
    scoresTable.hidden = results.length === 0;
    scoresBody.replaceChildren();
    for (const { score, character, date } of results) {
      const row = scoresBody.insertRow();
      row.insertCell().textContent = scoreNumber.format(score);
      row.insertCell().textContent = character;
      const time = document.createElement('time');
      time.dateTime = date;
      time.textContent = scoreDate.format(new Date(date));
      row.insertCell().append(time);
    }
  });

  return {
    show({ onRunnerStart, onCoachingStart }) {
      menu.hidden = false;
      deviceScreen.hidden = true;
      helpScreen.hidden = true;
      scoresScreen.hidden = true;
      homeScreen.hidden = false;
      coachingUi.style.display = 'none';
      pauseButton.style.display = 'none';
      hudElement.style.display = 'none';
      updateDeviceStatus();

      runnerButton.onclick = select(runnerButton, onRunnerStart);
      coachingButton.onclick = select(coachingButton, () => changeScene(onCoachingStart));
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

