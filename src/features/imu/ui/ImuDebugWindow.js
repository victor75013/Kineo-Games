import { COMMON_TEXTS } from '../../../../content/common/texts.js';
import { IMU_CONFIG } from '../config/imuConfig.js';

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
  const board = document.getElementById('imu-nano-board');
  const accelCanvas = document.getElementById('imu-accel-graph');
  const gyroCanvas = document.getElementById('imu-gyro-graph');

  let wasConnected = false;
  let closedForCurrentConnection = false;
  const graphHistory = [];

  // Animation frame smoothing for the 3D board
  let targetMatrix = null;
  let currentMatrix = null;
  let animFrameId = null;

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpMatrixStrings(mA, mB, t) {
    if (!mA) return mB;
    // Parse both matrix3d strings and lerp each of the 16 values
    const parse = (s) => s.replace('matrix3d(', '').replace(')', '').split(',').map(Number);
    const a = parse(mA);
    const b = parse(mB);
    const result = a.map((v, i) => lerp(v, b[i], t));
    return `matrix3d(${result.join(',')})`;
  }

  function tickAnimation() {
    if (!board || !targetMatrix) {
      animFrameId = null;
      return;
    }

    currentMatrix = lerpMatrixStrings(currentMatrix, targetMatrix, 0.25);
    board.style.transform = currentMatrix;

    // Keep ticking if still moving
    animFrameId = requestAnimationFrame(tickAnimation);
  }

  function scheduleMatrixUpdate(matrix3d) {
    targetMatrix = matrix3d;
    if (!animFrameId) {
      animFrameId = requestAnimationFrame(tickAnimation);
    }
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
    }
  }

  function close() {
    if (dialog && dialog.open) {
      dialog.close();
    }
    if (animFrameId) {
      cancelAnimationFrame(animFrameId);
      animFrameId = null;
    }
  }

  function applyMeasurement(state) {
    if (!statusValue || !rollValue || !pitchValue || !board) return;

    // imuData is already the processed+filtered measurement from imuConnectionModel
    const measurement = state.imuData;
    if (!measurement) return;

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

    // --- 3D Board: use matrix3d (quaternion-derived, full 360° no gimbal lock) ---
    if (measurement.matrix3d) {
      scheduleMatrixUpdate(measurement.matrix3d);
    } else {
      // Fallback: Euler angles (for older data without quaternion) — still better clamp-free
      const roll = measurement.roll || 0;
      const pitch = measurement.pitch || 0;
      const yaw = measurement.yaw || 0;
      const fallbackMatrix = `rotateZ(${yaw}deg) rotateY(${roll}deg) rotateX(${-pitch}deg)`;
      if (board) board.style.transform = fallbackMatrix;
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
    update(state) {
      if (state.status !== 'connected') {
        wasConnected = false;
        closedForCurrentConnection = false;
        close();
        return;
      }

      if (!wasConnected && !closedForCurrentConnection) {
        open();
      }

      wasConnected = true;

      if (state.imuData) {
        applyMeasurement(state);
      }
    }
  };
}
