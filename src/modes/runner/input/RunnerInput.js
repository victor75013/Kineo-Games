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
  canQuickStart = () => false,
  onStart,
  onLeft,
  onRight,
  onJump,
  onSlide
}) {
  window.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.repeat || e.target.closest?.('#runner-wardrobe')) return;

    // Ne rien faire si le mode Runner n'est pas le mode actif
    if (!isActive()) return;

    if (!isPlaying()) {
      // Autoriser le démarrage rapide uniquement si permis (ex: après un Game Over)
      if (canQuickStart() && !(e.target instanceof HTMLButtonElement)) {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          onStart();
        }
      }
      return;
    }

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
  let peakPitch = -Infinity;

  function resetVerticalInput() {
    phase = 'neutral';
    neutralSince = null;
    startedAt = null;
    peakAx = -Infinity;
    peakPitch = -Infinity;
  }

  function resetImuInput() {
    lateralArmed = false;
    lateralIssued = false;
    lastSample = null;
    resetVerticalInput();
  }

  function updateVerticalInput(ax, gy, pitch, previousGy, now) {
    const neutral = ax <= gestures.neutralAxG && Math.abs(gy) <= gestures.neutralMaxGyDps;
    if (phase === 'neutral') {
      if (neutral) {
        neutralSince ??= now;
        if (now - neutralSince >= gestures.neutralHoldMs) {
          resetVerticalInput();
          phase = 'armed';
        }
      } else {
        neutralSince = null;
      }
      return;
    }

    if (phase === 'armed') {
      if (!(previousGy < gestures.triggerGyDps && gy >= gestures.triggerGyDps)) return;
      phase = 'tracking';
      startedAt = now;
    }

    peakAx = Math.max(peakAx, ax);
    peakPitch = Math.max(peakPitch, pitch);
    const sagittal = peakPitch >= gestures.sagittalMinPitchDeg;
    const jump = sagittal && peakAx >= gestures.kneeAxG;
    const squat = sagittal && peakAx >= gestures.squatAxG && gy <= gestures.returnGyDps
      && peakAx - ax >= gestures.peakDropG;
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
    if (!isActive() || !isPlaying()) return resetImuInput();
    const sample = getImuSample();
    if (!sample) return resetImuInput();
    const { ax, gy, pitch, roll, receivedAt: now } = sample;
    if (!Number.isFinite(ax) || !Number.isFinite(gy) || !sample.isTareActive
      || !Number.isFinite(pitch) || !Number.isFinite(now)
      || performance.now() - now > gestures.maxSampleGapMs) {
      return resetImuInput();
    }
    if (sample === lastSample) return;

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

    const validRoll = Number.isFinite(roll);
    const lateralNeutral = validRoll && Math.abs(roll) <= gestures.lateralNeutralDeg;
    // Seule une commande exécutée verrouille le plan latéral.
    if (lateralIssued) {
      if (!validRoll) return resetImuInput();
      if (!lateralNeutral) return;
      lateralIssued = false;
      startedAt = null;
    }

    updateVerticalInput(ax, gy, pitch, previousGy, now);
    if (!validRoll || peakPitch >= gestures.sagittalMinPitchDeg) {
      lateralArmed = false;
      return;
    }
    if (lateralNeutral) lateralArmed = true;

    if (lateralArmed && Math.abs(roll) >= gestures.lateralTriggerDeg
      && ax <= gestures.lateralMaxAxG) {
      resetVerticalInput();
      lateralArmed = false;
      lateralIssued = true;
      startedAt = now;
      if (roll < 0) onLeft();
      else onRight();
    }
  }

  return { updateImuInput, resetImuInput };
}
