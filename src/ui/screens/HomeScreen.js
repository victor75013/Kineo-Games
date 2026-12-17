/* --------------------------------------------------
   Fichier : src/ui/screens/HomeScreen.js
   Rôle    : Écran d'accueil et choix d'un mode de jeu
-------------------------------------------------- */

import { COMMON_TEXTS } from '../../../content/common/texts.js';
import { loadTopRunnerScores } from '../../core/storage.js';
import { setupCreditsScreen } from './CreditsScreen.js';
import { setupDeviceGuide } from './DeviceGuide.js';
import { enterRunner as playRunnerTransition } from './RunnerTransition.js';
import { createImuMonitor } from './ImuMonitor.js';
import { setupEmgMonitor } from './EmgMonitor.js';
import { setupThemeToggle } from './ThemeToggle.js';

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

export function createHomeScreen(imuConnection, emgConnection, openImuDebug) {
  const homeScreen = document.getElementById('home-screen');
  setupThemeToggle(document.getElementById('home-theme-btn'));
  const menu = homeScreen.querySelector('.home-mode-picker');
  const creditsDialog = document.getElementById('home-credits-dialog');
  const runnerButton = document.getElementById('runner-btn');
  const coachingButton = document.getElementById('coaching-btn');
  const deviceButton = document.getElementById('home-device-btn');
  const deviceStatus = document.getElementById('home-device-status');
  const deviceScreen = document.getElementById('home-device-screen');
  const imuVisualizer = document.getElementById('home-imu-visualizer');
  const imuMonitor = createImuMonitor(document.getElementById('home-imu-monitor'), imuConnection.getTelemetry);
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
  const emgDialog = setupEmgMonitor(document.getElementById('emg-tools'), document.getElementById('home-emg-btn'), emgConnection);

  const guide = setupDeviceGuide(deviceScreen, imuConnection, imuMonitor);
  imuVisualizer.onclick = openImuDebug;
  let connectionStatus;
  let connectionError;
  let bluetoothSupported;
  imuConnection.subscribe(({ status, error, isSupported }) => {
    if (status === connectionStatus && error === connectionError && isSupported === bluetoothSupported) return;
    connectionStatus = status;
    connectionError = error;
    bluetoothSupported = isSupported;

    const connected = status === 'connected';
    const connecting = status === 'connecting';
    const label = connected ? 'Bibou connecté' : connecting ? 'Connexion à Bibou…' : 'Bibou non connecté';
    deviceButton.toggleAttribute('data-connected', connected);
    deviceButton.querySelector('.home-action-label').textContent = label;
    deviceStatus.textContent = label;
    guide.update({ connected, connecting, cancelled: status === 'cancelled', error, isSupported });
    imuVisualizer.hidden = !connected;
  });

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
      if (screen === deviceScreen) guide.close();
      screen.hidden = true;
      button.focus();
    }));
  }

  bindPanel(deviceButton, deviceScreen, deviceBack, guide.open);
  helpButton.onclick = select(helpButton, () => helpScreen.showModal());
  helpBack.onclick = () => helpScreen.close();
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
      if (helpScreen.open) helpScreen.close();
      scoresScreen.hidden = true;
      homeScreen.hidden = false;
      coachingUi.style.display = 'none';
      pauseButton.style.display = 'none';
      hudElement.style.display = 'none';

      runnerButton.onclick = select(runnerButton, onRunnerStart);
      coachingButton.onclick = select(coachingButton, () => changeScene(onCoachingStart));
    },
    enterRunner(prepare, enter) {
      return playRunnerTransition(homeScreen, prepare, enter);
    },
    calibrateRunner() {
      if (connectionStatus !== 'connected') return true;

      const host = document.getElementById('runner-entry-actions');
      const originalParent = deviceScreen.parentElement;
      const originalNextSibling = deviceScreen.nextSibling;
      const previousBackText = deviceBack.textContent;

      if (host) {
        deviceScreen.classList.add('device-screen--embedded');
        host.appendChild(deviceScreen);
      } else {
        menu.hidden = true;
        scoresScreen.hidden = true;
        homeScreen.hidden = false;
      }
      deviceBack.textContent = 'Annuler';
      deviceScreen.hidden = false;
      guide.open();

      return new Promise(resolve => {
        const previousBackHandler = deviceBack.onclick;
        let settled = false;
        const finish = result => {
          if (settled) return;
          settled = true;
          deviceBack.onclick = previousBackHandler;
          deviceBack.textContent = previousBackText;
          deviceScreen.classList.remove('device-screen--embedded');
          deviceScreen.hidden = true;
          if (originalParent) {
            originalParent.insertBefore(deviceScreen, originalNextSibling);
          }
          homeScreen.hidden = true;
          resolve(result);
        };
        deviceBack.onclick = () => {
          guide.cancelCalibration();
          finish(false);
        };
        if (!guide.startCalibration({
          onComplete: () => finish(true),
          onCancel: () => finish(false)
        })) finish(false);
      });
    },
    hide() {
      if (creditsDialog.open) creditsDialog.close();
      if (emgDialog.open) emgDialog.close();
      if (helpScreen.open) helpScreen.close();
      homeScreen.hidden = true;
    }
  };
}

