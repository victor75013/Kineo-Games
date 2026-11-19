/* --------------------------------------------------
   Fichier : src/ui/screens/HomeScreen.js
   Rôle    : Écran d'accueil pour choisir le mode (Runner ou Coaching)
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { COMMON_TEXTS } from '../../../content/common/texts.js';

export function createHomeScreen() {
  const overlay = document.getElementById('overlay');
  const pauseButton = document.getElementById('pause-btn');
  const coachingUi = document.getElementById('coaching-ui');
  const hudElement = document.getElementById('hud');

  function getImuStatusLabel(imu) {
    if (!imu.isSupported) {
      return COMMON_TEXTS.home.imuUnsupported;
    }

    if (imu.status === 'connected') {
      return `${COMMON_TEXTS.home.imuConnected}: ${imu.deviceName}`;
    }

    if (imu.status === 'connecting') {
      return imu.scanMessage || COMMON_TEXTS.home.imuConnecting;
    }

    if (imu.status === 'error') {
      return `${COMMON_TEXTS.home.imuError}: ${imu.error}`;
    }

    return COMMON_TEXTS.home.imuIdle;
  }

  function getImuButtonLabel(imu) {
    if (imu.status === 'connected') {
      return COMMON_TEXTS.home.imuDisconnectButton;
    }

    if (imu.status === 'connecting') {
      return COMMON_TEXTS.home.imuConnectingButton;
    }

    return COMMON_TEXTS.home.imuConnectButton;
  }

  function updateImuUi(imu) {
    const imuButton = document.getElementById('imu-connect-btn');
    const visualizerButton = document.getElementById('imu-visualizer-btn');
    const imuStatus = document.getElementById('imu-status');
    const scanPanel = document.getElementById('imu-scan-panel');
    const progressBar = document.getElementById('imu-progress-bar');
    const progressText = document.getElementById('imu-progress-text');
    const scanLogList = document.getElementById('imu-scan-log');

    if (!imuButton || !imuStatus) {
      return;
    }

    imuButton.textContent = getImuButtonLabel(imu);
    imuButton.disabled = !imu.isSupported || imu.isBusy;
    imuStatus.textContent = getImuStatusLabel(imu);

    if (visualizerButton) {
      visualizerButton.hidden = imu.status !== 'connected';
    }

    if (scanPanel && progressBar && progressText && scanLogList) {
      const shouldShowScanPanel = imu.status === 'connecting' || imu.status === 'error';
      scanPanel.hidden = !shouldShowScanPanel;
      progressBar.style.width = `${imu.scanProgress || 0}%`;
      progressText.textContent = imu.scanMessage || COMMON_TEXTS.home.imuScanningIdle;

      scanLogList.innerHTML = '';
      (imu.scanLog || []).forEach((line) => {
        const item = document.createElement('li');
        item.textContent = line;
        scanLogList.appendChild(item);
      });
    }
  }

  return {
    show({ onRunnerStart, onCoachingStart, imu }) {
      overlay.innerHTML = `<h1>${COMMON_TEXTS.home.title}</h1>
        <div class="mode-actions">
          <button id="runner-btn" type="button">${COMMON_TEXTS.home.runnerButton}</button>
          <button id="coaching-btn" type="button">${COMMON_TEXTS.home.coachingButton}</button>
        </div>`;

      if (imu) {
        overlay.innerHTML += `<div class="imu-actions">
          <button id="imu-connect-btn" type="button"></button>
          <button id="imu-visualizer-btn" type="button" hidden>${COMMON_TEXTS.home.imuVisualizerButton}</button>
          <p id="imu-status" class="imu-status" aria-live="polite"></p>
          <section id="imu-scan-panel" class="imu-scan-panel" hidden aria-live="polite">
            <h2>${COMMON_TEXTS.home.imuScanTitle}</h2>
            <div class="imu-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="${COMMON_TEXTS.home.imuScanTitle}">
              <div id="imu-progress-bar" class="imu-progress-bar"></div>
            </div>
            <p id="imu-progress-text" class="imu-progress-text"></p>
            <ul id="imu-scan-log" class="imu-scan-log"></ul>
          </section>
        </div>`;
      }

      overlay.style.display = 'flex';
      coachingUi.style.display = 'none';
      pauseButton.style.display = 'none';
      hudElement.style.display = 'none';

      document.getElementById('runner-btn').onclick = onRunnerStart;
      document.getElementById('coaching-btn').onclick = onCoachingStart;

      if (imu) {
        document.getElementById('imu-connect-btn').onclick = imu.onToggleConnection;
        document.getElementById('imu-visualizer-btn').onclick = imu.onOpenVisualizer;
        updateImuUi(imu.state);
      }
    },
    updateImu(state) {
      updateImuUi(state);
    },
    hide() {
      overlay.style.display = 'none';
    }
  };
}

