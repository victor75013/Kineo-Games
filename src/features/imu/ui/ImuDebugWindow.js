import { COMMON_TEXTS } from '../../../../content/common/texts.js';
import { IMU_CONFIG } from '../config/imuConfig.js';
import { createImuBoard3dView } from './ImuBoard3dView.js';

const MAX_GRAPH_POINTS = IMU_CONFIG.maxGraphPoints || 90;

function pushPoint(buffer, point) {
  buffer.push(point);
  if (buffer.length > MAX_GRAPH_POINTS) {
    buffer.shift();
  }
}

function drawGraph(canvas, history, fields, labels, colors, minValue, maxValue) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const width = canvas.width;
  const height = canvas.height;
  const span = maxValue - minValue || 1;
  const stepX = history.length > 1 ? width / (history.length - 1) : width;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(47, 38, 28, 0.05)';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(47, 38, 28, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, height / 2);
  ctx.lineTo(width, height / 2);
  ctx.stroke();

  fields.forEach((field, index) => {
    ctx.strokeStyle = colors[index];
    ctx.lineWidth = 2;
    ctx.beginPath();

    history.forEach((sample, sampleIndex) => {
      const x = sampleIndex * stepX;
      const normalized = (sample[field] - minValue) / span;
      const y = height - normalized * height;

      if (sampleIndex === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });

    ctx.stroke();
  });

  ctx.font = '12px sans-serif';
  labels.forEach((label, index) => {
    ctx.fillStyle = colors[index];
    ctx.fillText(label, 10 + index * 56, 16);
  });
}

export function createImuDebugWindow({ onCalibrate } = {}) {
  const dialog = document.getElementById('imu-debug-dialog');
  const closeButton = document.getElementById('imu-debug-close-btn');
  const calibrateButton = document.getElementById('imu-debug-calibrate-btn');
  const statusValue = document.getElementById('imu-debug-status-value');
  const stabilityValue = document.getElementById('imu-debug-stability-value');
  const sourceValue = document.getElementById('imu-debug-source-value');
  const lastHexValue = document.getElementById('imu-debug-hex-value');
  const rollValue = document.getElementById('imu-debug-roll-value');
  const pitchValue = document.getElementById('imu-debug-pitch-value');
  const yawValue = document.getElementById('imu-debug-yaw-value');
  const magStatusValue = document.getElementById('imu-debug-mag-status-value');
  const magVectorValue = document.getElementById('imu-debug-mag-vector-value');
  const magNormValue = document.getElementById('imu-debug-mag-norm-value');
  const magFrequencyValue = document.getElementById('imu-debug-mag-frequency-value');
  const magAgeValue = document.getElementById('imu-debug-mag-age-value');
  const magServiceValue = document.getElementById('imu-debug-mag-service-value');
  const magCharacteristicValue = document.getElementById('imu-debug-mag-characteristic-value');
  const magPropertiesValue = document.getElementById('imu-debug-mag-properties-value');
  const magSubscriptionValue = document.getElementById('imu-debug-mag-subscription-value');
  const magErrorValue = document.getElementById('imu-debug-mag-error-value');
  const magNotificationsValue = document.getElementById('imu-debug-mag-notifications-value');
  const magBytesValue = document.getElementById('imu-debug-mag-bytes-value');
  const magValidPacketsValue = document.getElementById('imu-debug-mag-valid-packets-value');
  const magInvalidPacketsValue = document.getElementById('imu-debug-mag-invalid-packets-value');
  const boardCanvas = document.getElementById('imu-board-canvas');
  const board3dView = createImuBoard3dView(boardCanvas);
  const accelCanvas = document.getElementById('imu-accel-graph');
  const gyroCanvas = document.getElementById('imu-gyro-graph');
  const magCanvas = document.getElementById('imu-mag-graph');
  const magReadings = document.getElementById('imu-mag-readings');
  const magHistory = [];

  let wasConnected = false;
  let closedForCurrentConnection = false;
  const graphHistory = [];

  function resetNeutralView(state) {
    if (statusValue) {
      statusValue.textContent = state?.deviceStatus ? `${state.status} (${state.deviceStatus})` : (state?.status || 'idle');
    }
    if (sourceValue) {
      sourceValue.textContent = state?.deviceStatus ? `statut (${state.deviceStatus})` : '--';
    }
    if (lastHexValue) {
      lastHexValue.textContent = '--';
    }
    if (rollValue) rollValue.textContent = '0.0°';
    if (pitchValue) pitchValue.textContent = '0.0°';
    if (yawValue) yawValue.textContent = '0.0°';
    updateMagnetometer(state);
    if (stabilityValue) stabilityValue.textContent = '--';
    board3dView.reset();
  }

  function applyTexts() {
    const title = document.getElementById('imu-debug-title');
    const closeLabel = document.getElementById('imu-debug-close-btn');
    const calibrateLabel = document.getElementById('imu-debug-calibrate-btn');
    const boardTitle = document.getElementById('imu-debug-board-title');
    const accelTitle = document.getElementById('imu-debug-accel-title');
    const gyroTitle = document.getElementById('imu-debug-gyro-title');
    const statusLabel = document.getElementById('imu-debug-status-label');
    const stabilityLabel = document.getElementById('imu-debug-stability-label');
    const sourceLabel = document.getElementById('imu-debug-source-label');
    const payloadLabel = document.getElementById('imu-debug-payload-label');
    const rollLabel = document.getElementById('imu-debug-roll-label');
    const pitchLabel = document.getElementById('imu-debug-pitch-label');
    const yawLabel = document.getElementById('imu-debug-yaw-label');

    if (title) title.textContent = COMMON_TEXTS.imuDebug.title;
    if (closeLabel) closeLabel.textContent = COMMON_TEXTS.imuDebug.closeButton;
    if (calibrateLabel) calibrateLabel.textContent = COMMON_TEXTS.imuDebug.calibrateButton;
    if (boardTitle) boardTitle.textContent = COMMON_TEXTS.imuDebug.boardTitle;
    if (accelTitle) accelTitle.textContent = COMMON_TEXTS.imuDebug.accelTitle;
    if (gyroTitle) gyroTitle.textContent = COMMON_TEXTS.imuDebug.gyroTitle;
    if (statusLabel) statusLabel.textContent = `${COMMON_TEXTS.imuDebug.statusLabel}:`;
    if (stabilityLabel) stabilityLabel.textContent = `${COMMON_TEXTS.imuDebug.stabilityLabel}:`;
    if (sourceLabel) sourceLabel.textContent = `${COMMON_TEXTS.imuDebug.sourceLabel}:`;
    if (payloadLabel) payloadLabel.textContent = `${COMMON_TEXTS.imuDebug.payloadLabel}:`;
    if (rollLabel) rollLabel.textContent = `${COMMON_TEXTS.imuDebug.rollLabel}:`;
    if (pitchLabel) pitchLabel.textContent = `${COMMON_TEXTS.imuDebug.pitchLabel}:`;
    if (yawLabel) yawLabel.textContent = `${COMMON_TEXTS.imuDebug.yawLabel || 'Yaw'}:`;
  }

  function open() {
    if (dialog && !dialog.open) {
      dialog.showModal();
      board3dView.resize();
    }
  }

  function close() {
    if (dialog && dialog.open) {
      dialog.close();
    }
  }

  function updateMagnetometer(state) {
    const mag = state?.magData;
    const last = magHistory[magHistory.length - 1];
    if (state?.status !== 'connected' || mag?.status !== 'connected'
      || ![mag.mx, mag.my, mag.mz].every(Number.isFinite)) {
      if (magReadings) magReadings.textContent = mag?.status === 'stale'
        ? 'Données périmées' : 'En attente de mesures';
      if (last) {
        magHistory.length = 0;
        magCanvas?.getContext('2d')?.clearRect(0, 0, magCanvas.width, magCanvas.height);
      }
    } else if (!last || last.validPackets !== mag.validPackets) {
      pushPoint(magHistory, mag);
      if (magReadings) {
        magReadings.textContent = `Mx ${mag.mx.toFixed(2)} · My ${mag.my.toFixed(2)} · Mz ${mag.mz.toFixed(2)} µT`;
      }
      const limit = IMU_CONFIG.magNormMax;
      drawGraph(magCanvas, magHistory, ['mx', 'my', 'mz'], ['Mx', 'My', 'Mz'],
        ['#cf3f2b', '#0e9d80', '#2742c8'], -limit, limit);
    }
    const statusLabels = {
      'not-found': 'Caractéristique non trouvée',
      unsupported: 'Notify/Indicate absent',
      'subscription-error': 'Erreur abonnement',
      'waiting-data': 'Abonnement réussi — attente données',
      connected: 'Connecté',
      stale: 'Données périmées'
    };

    if (!mag) {
      if (magStatusValue) magStatusValue.textContent = 'Non trouvé';
      return;
    }

    if (magStatusValue) magStatusValue.textContent = statusLabels[mag.status] || mag.status;

    if (magVectorValue) {
      magVectorValue.textContent = mag.mx !== null
        ? `${mag.mx.toFixed(2)} / ${mag.my.toFixed(2)} / ${mag.mz.toFixed(2)}`
        : '-- / -- / --';
    }

    if (magNormValue) magNormValue.textContent = mag.norm !== null ? mag.norm.toFixed(2) : '--';
    if (magFrequencyValue) magFrequencyValue.textContent = mag.receptionFrequencyHz > 0 ? `${mag.receptionFrequencyHz.toFixed(1)} Hz` : '-- Hz';
    if (magAgeValue) magAgeValue.textContent = mag.ageMs !== null ? `${Math.round(mag.ageMs)} ms` : '--';
    if (magServiceValue) magServiceValue.textContent = mag.serviceUuid || '--';
    if (magCharacteristicValue) magCharacteristicValue.textContent = mag.characteristicUuid || '--';

    if (magPropertiesValue) {
      magPropertiesValue.textContent = mag.properties
        ? `Read=${!!mag.properties.read} Notify=${!!mag.properties.notify} Indicate=${!!mag.properties.indicate}`
        : '--';
    }

    if (magSubscriptionValue) magSubscriptionValue.textContent = mag.subscription || '--';

    if (magErrorValue) {
      magErrorValue.textContent = mag.subscriptionErrorName || mag.subscriptionErrorMessage
        ? `${mag.subscriptionErrorName || 'Erreur'}: ${mag.subscriptionErrorMessage || ''}`
        : '--';
    }

    if (magNotificationsValue) magNotificationsValue.textContent = String(mag.notificationsReceived || 0);
    if (magBytesValue) magBytesValue.textContent = String(mag.bytesReceived || 0);
    if (magValidPacketsValue) magValidPacketsValue.textContent = String(mag.validPackets || 0);
    if (magInvalidPacketsValue) magInvalidPacketsValue.textContent = String(mag.invalidPackets || 0);
  }

  function applyMeasurement(state) {
    updateMagnetometer(state);
    if (!statusValue || !rollValue || !pitchValue) return;

    // imuData is already the processed+filtered measurement from imuConnectionModel
    const measurement = state.imuData;
    if (!measurement || measurement === graphHistory[graphHistory.length - 1]) return;

    pushPoint(graphHistory, measurement);

    statusValue.textContent = state.status;

    if (sourceValue) {
      sourceValue.textContent = `${measurement.sourceType} (${measurement.format})`;
    }

    if (lastHexValue) {
      lastHexValue.textContent = measurement.hex || '--';
    }

    rollValue.textContent = `${measurement.roll.toFixed(1)}°`;
    pitchValue.textContent = `${measurement.pitch.toFixed(1)}°`;

    if (yawValue) {
      yawValue.textContent = `${(measurement.yaw || 0).toFixed(1)}°`;
    }

    if (stabilityValue) {
      if (measurement.isStationary) {
        stabilityValue.innerHTML = `<span class="imu-stability-badge stable">${COMMON_TEXTS.imuDebug.stableBadge}</span>`;
      } else {
        stabilityValue.innerHTML = `<span class="imu-stability-badge moving">${COMMON_TEXTS.imuDebug.movingBadge}</span>`;
      }
    }

    // --- 3D Board: application directe du quaternion dans Three.js ---
    if (measurement.quaternion) {
      board3dView.setQuaternion(measurement.quaternion);
    } else {
      board3dView.reset();
    }

    // Graphs
    drawGraph(
      accelCanvas,
      graphHistory,
      ['ax', 'ay', 'az'],
      [COMMON_TEXTS.imuDebug.axLabel, COMMON_TEXTS.imuDebug.ayLabel, COMMON_TEXTS.imuDebug.azLabel],
      ['#cf3f2b', '#0e9d80', '#2742c8'],
      -2,
      2
    );

    drawGraph(
      gyroCanvas,
      graphHistory,
      ['gx', 'gy', 'gz'],
      [COMMON_TEXTS.imuDebug.gxLabel, COMMON_TEXTS.imuDebug.gyLabel, COMMON_TEXTS.imuDebug.gzLabel],
      ['#cf3f2b', '#0e9d80', '#2742c8'],
      -300,
      300
    );
  }

  if (closeButton) {
    closeButton.onclick = () => {
      closedForCurrentConnection = true;
      close();
    };
  }

  if (calibrateButton && typeof onCalibrate === 'function') {
    calibrateButton.onclick = () => {
      onCalibrate();
      const originalText = calibrateButton.textContent;
      calibrateButton.textContent = COMMON_TEXTS.imuDebug.calibratedBadge || 'Calibré !';
      setTimeout(() => {
        calibrateButton.textContent = originalText;
      }, 1200);
    };
  }

  applyTexts();

  return {
    open,
    close,
    dispose: () => board3dView.dispose(),
    update(state) {
      if (state.status !== 'connected') {
        wasConnected = false;
        closedForCurrentConnection = false;
        graphHistory.length = 0;
        if (!dialog?.open) return;
        resetNeutralView(state);
        close();
        return;
      }

      if (!wasConnected && !closedForCurrentConnection) {
        open();
      }

      wasConnected = true;
      if (!dialog?.open) return;

      if (state.imuData) {
        applyMeasurement(state);
      } else {
        graphHistory.length = 0;
        resetNeutralView(state);
      }
    }
  };
}
