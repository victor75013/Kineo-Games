/* --------------------------------------------------
   Fichier : src/modes/runner/input/RunnerInput.js
   Rôle    : Commandes clavier et gestes IMU pour le mode Endless Runner
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

import { RUNNER_CONFIG } from '../config/config.js';

export function registerRunnerInput({
  getImuSample = () => null,
  isActive = () => true,
  isPlaying,
  isGrounded,
  onLeft,
  onRight,
  onJump,
  onSlide
}) {
  window.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.repeat || e.target.closest?.('#runner-wardrobe[open]')) return;

    // Ne rien faire si le mode Runner n'est pas le mode actif
    if (!isActive()) return;

    if (!isPlaying()) return;

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      onLeft();
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      onRight();
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
      e.preventDefault();
      onJump();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      onSlide();
    }
  });

  const gestures = RUNNER_CONFIG.imuGestures;
  let lateralArmed = false;
  let lateralIssued = false;
  let lastSample = null;
  let phase = 'neutral';
  let neutralSince = null;
  let startedAt = null;
  let peakAx = -Infinity;
  let peakAz = -Infinity;
  let peakPitch = -Infinity;
  let neutralYaw = null;
  let minDeltaYaw = Infinity;
  let refRoll = 0;
  let refPitch = 0;
  let refAx = null;
  let refAy = null;
  let refAz = null;
  let neutralWindow = [];
  let lastAdaptAt = null;
  let lastTareKey = null;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function median(values) {
    const sorted = values.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) * 0.5
      : sorted[mid];
  }

  function normalizeAngleDeg(angle) {
    let delta = (angle + 180) % 360;
    if (delta < 0) delta += 360;
    return delta - 180;
  }

  function resetVerticalInput() {
    phase = 'neutral';
    neutralSince = null;
    startedAt = null;
    peakAx = -Infinity;
    peakAz = -Infinity;
    peakPitch = -Infinity;
    neutralYaw = null;
    minDeltaYaw = Infinity;
  }

  function resetGestureState() {
    lateralArmed = false;
    lateralIssued = false;
    lastSample = null;
    resetVerticalInput();
  }

  function resetAdaptiveNeutral() {
    refRoll = 0;
    refPitch = 0;
    refAx = null;
    refAy = null;
    refAz = null;
    neutralWindow = [];
    lastAdaptAt = null;
    lastTareKey = null;
  }

  function clearNeutralWindow() {
    neutralWindow = [];
    lastAdaptAt = null;
  }

  function resetImuInput() {
    resetGestureState();
    resetAdaptiveNeutral();
  }

  function updateAdaptiveNeutral(sample, now) {
    const adaptive = gestures.adaptiveNeutral;
    if (!adaptive?.enabled) {
      clearNeutralWindow();
      return;
    }

    const { ax, ay, az, gy, gx, gz, roll, pitch } = sample;
    const hasAyAz = Number.isFinite(ay) && Number.isFinite(az);
    const hasAllGyro = Number.isFinite(gx) && Number.isFinite(gy) && Number.isFinite(gz);
    const maxAxisDps = adaptive.maxGyroAxisDps ?? adaptive.maxGyroNormDps;
    const gyroCalm = hasAllGyro
      ? Math.abs(gx) <= maxAxisDps && Math.abs(gy) <= maxAxisDps && Math.abs(gz) <= maxAxisDps
      : Math.abs(gy) <= maxAxisDps;
    const accelNormOk = !hasAyAz || Math.abs(Math.hypot(ax, ay, az) - 1) <= (adaptive.maxAccelNormErrorG ?? 0.06);
    const hasRefAccel = refAx !== null && refAy !== null && refAz !== null;
    const maxDeltaG = adaptive.maxAccelDeltaG ?? 0.10;
    const accelMatchesRef = !hasRefAccel
      || (Math.abs(ax - refAx) <= maxDeltaG
        && (!hasAyAz || (Math.abs(ay - refAy) <= maxDeltaG && Math.abs(az - refAz) <= maxDeltaG)));

    if (phase === 'tracking' || !gyroCalm || !accelNormOk || !accelMatchesRef) {
      clearNeutralWindow();
      return;
    }

    neutralWindow.push({ t: now, ax, ay: hasAyAz ? ay : 0, az: hasAyAz ? az : 0, roll, pitch });
    const cutoff = now - adaptive.windowMs;
    while (neutralWindow.length > 0 && neutralWindow[0].t < cutoff) {
      neutralWindow.shift();
    }

    if (neutralWindow.length < 2 || now - neutralWindow[0].t < adaptive.windowMs) {
      return;
    }

    const dRolls = neutralWindow.map((entry) => normalizeAngleDeg(entry.roll - refRoll));
    const dPitches = neutralWindow.map((entry) => normalizeAngleDeg(entry.pitch - refPitch));
    const rollRange = Math.max(...dRolls) - Math.min(...dRolls);
    const pitchRange = Math.max(...dPitches) - Math.min(...dPitches);

    if (rollRange > adaptive.maxRangeDeg || pitchRange > adaptive.maxRangeDeg) {
      clearNeutralWindow();
      return;
    }

    if (!hasRefAccel) {
      refAx = median(neutralWindow.map((entry) => entry.ax));
      refAy = median(neutralWindow.map((entry) => entry.ay));
      refAz = median(neutralWindow.map((entry) => entry.az));
      lastAdaptAt = now;
      return;
    }

    const medRoll = median(dRolls);
    const medPitch = median(dPitches);
    const dtSec = lastAdaptAt !== null ? Math.max(0, (now - lastAdaptAt) / 1000) : 0;
    lastAdaptAt = now;
    if (dtSec <= 0) return;

    const alpha = 1 - Math.exp(-dtSec / (adaptive.timeConstantMs / 1000));
    const maxStep = adaptive.maxRateDegPerSec * dtSec;
    const stepRoll = clamp(medRoll * alpha, -maxStep, maxStep);
    const stepPitch = clamp(medPitch * alpha, -maxStep, maxStep);

    refRoll = clamp(normalizeAngleDeg(refRoll + stepRoll), -adaptive.maxOffsetDeg, adaptive.maxOffsetDeg);
    refPitch = clamp(normalizeAngleDeg(refPitch + stepPitch), -adaptive.maxOffsetDeg, adaptive.maxOffsetDeg);
  }

  function updateVerticalInput(ax, az, gy, pitch, yaw, previousGy, now) {
    const neutral = ax <= gestures.neutralAxG && Math.abs(gy) <= gestures.neutralMaxGyDps;
    if (phase === 'neutral') {
      if (neutral) {
        neutralSince ??= now;
        if (now - neutralSince >= gestures.neutralHoldMs) {
          resetVerticalInput();
          phase = 'armed';
          neutralYaw = Number.isFinite(yaw) ? yaw : null;
        }
      } else {
        neutralSince = null;
      }
      return;
    }

    if (phase === 'armed') {
      if (Number.isFinite(yaw)) neutralYaw ??= yaw;
      if (!(previousGy < gestures.triggerGyDps && gy >= gestures.triggerGyDps)) return;
      phase = 'tracking';
      startedAt = now;
    }

    peakAx = Math.max(peakAx, ax);
    peakAz = Math.max(peakAz, az);
    peakPitch = Math.max(peakPitch, pitch);
    if (neutralYaw !== null && Number.isFinite(yaw)) {
      minDeltaYaw = Math.min(minDeltaYaw, normalizeAngleDeg(yaw - neutralYaw));
    }
    const sagittal = peakPitch >= gestures.sagittalMinPitchDeg;
    const hasYaw = neutralYaw !== null && Number.isFinite(minDeltaYaw);
    const jump = sagittal && peakAx >= gestures.kneeAxG
      && peakAx >= gestures.jumpMinAxG
      && (!hasYaw || minDeltaYaw <= gestures.jumpMaxDeltaYawDeg);
    const squat = sagittal && peakAz > gestures.squatAzG && gy <= gestures.returnGyDps
      && peakAz - az >= gestures.peakDropG;
    if (jump || squat || neutral) {
      // Garder le pic de tangage jusqu'au réarmement, y compris pendant le retour.
      phase = 'neutral';
      neutralSince = neutral ? now : null;
      // En vol, le geste reconnu reste consommé sans action à l'atterrissage.
      if (!isGrounded()) return;
      if (jump) onJump();
      else if (squat) onSlide();
    }
  }

  function updateImuInput() {
    if (!isActive()) return resetImuInput();
    if (!isPlaying()) {
      resetGestureState();
      clearNeutralWindow();
      return;
    }
    const sample = getImuSample();
    if (!sample) return resetImuInput();
    const { ax, az, gy, pitch, roll, yaw, receivedAt: now } = sample;
    if (!Number.isFinite(ax) || !Number.isFinite(az) || !Number.isFinite(gy) || !sample.isTareActive
      || !Number.isFinite(pitch) || !Number.isFinite(now)
      || performance.now() - now > gestures.maxSampleGapMs) {
      return resetImuInput();
    }
    if (sample === lastSample) return;

    const tareKey = sample.tareId ?? sample.tareSequence ?? sample.tareTimestamp ?? sample.isTareActive;
    if (lastTareKey !== null && tareKey !== lastTareKey) {
      resetAdaptiveNeutral();
    }
    lastTareKey = tareKey;

    // Un trou de réception ou une rupture du compteur matériel annule le geste.
    const previous = lastSample;
    if (previous) {
      const gap = now - previous.receivedAt;
      const sensorGap = sample.sensorTimestampMs != null && previous.sensorTimestampMs != null
        ? (sample.sensorTimestampMs - previous.sensorTimestampMs) | 0 : null;
      if (sample.isTareActive !== previous.isTareActive || gap < 0 || gap > gestures.maxSampleGapMs
        || (sensorGap !== null && (sensorGap <= 0 || sensorGap > gestures.maxSampleGapMs))) {
        resetImuInput();
      }
    }
    const previousGy = lastSample?.gy;
    lastSample = sample;
    if (startedAt !== null && now - startedAt > gestures.maxGestureMs) {
      return resetImuInput();
    }

    const adaptiveEnabled = gestures.adaptiveNeutral?.enabled === true;
    const relRoll = adaptiveEnabled && Number.isFinite(roll) ? normalizeAngleDeg(roll - refRoll) : roll;
    const relPitch = adaptiveEnabled ? normalizeAngleDeg(pitch - refPitch) : pitch;

    const validRoll = Number.isFinite(relRoll);
    const lateralNeutral = validRoll && Math.abs(relRoll) <= gestures.lateralNeutralDeg;
    // Seule une commande exécutée verrouille le plan latéral.
    if (lateralIssued) {
      if (!validRoll) return resetImuInput();
      if (!lateralNeutral) {
        updateAdaptiveNeutral(sample, now);
        return;
      }
      lateralIssued = false;
      startedAt = null;
    }

    updateVerticalInput(ax, az, gy, relPitch, yaw, previousGy, now);
    if (adaptiveEnabled && validRoll) {
      updateAdaptiveNeutral(sample, now);
    } else {
      clearNeutralWindow();
    }

    if (!validRoll || peakPitch >= gestures.sagittalMinPitchDeg) {
      lateralArmed = false;
      return;
    }
    if (lateralNeutral) lateralArmed = true;

    if (lateralArmed && Math.abs(relRoll) >= gestures.lateralTriggerDeg
      && ax <= gestures.lateralMaxAxG) {
      resetVerticalInput();
      lateralArmed = false;
      lateralIssued = true;
      startedAt = now;
      clearNeutralWindow();
      if (relRoll < 0) onLeft();
      else onRight();
    }
  }

  return { updateImuInput, resetImuInput };
}
