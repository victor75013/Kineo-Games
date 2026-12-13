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
  let lastSample = null;
  let phase = 'neutral';
  let neutralSince = null;
  let startedAt = null;
  let peakAx = -Infinity;

  function resetImuInput() {
    lastSample = null;
    phase = 'neutral';
    neutralSince = null;
    startedAt = null;
    peakAx = -Infinity;
  }

  function updateImuInput() {
    if (!isActive() || !isPlaying()) return resetImuInput();
    const sample = getImuSample();
    if (!sample) return resetImuInput();
    const { ax, gy, receivedAt: now } = sample;
    if (!Number.isFinite(ax) || !Number.isFinite(gy) || !Number.isFinite(now)
      || performance.now() - now > gestures.maxSampleGapMs) {
      return resetImuInput();
    }
    if (sample === lastSample) return;

    // Un trou de réception ou une rupture du compteur matériel annule le geste.
    if (lastSample) {
      const gap = now - lastSample.receivedAt;
      const sensorGap = sample.sensorTimestampMs != null && lastSample.sensorTimestampMs != null
        ? (sample.sensorTimestampMs - lastSample.sensorTimestampMs) | 0 : null;
      if (sample.isTareActive !== lastSample.isTareActive || gap < 0 || gap > gestures.maxSampleGapMs
        || (sensorGap !== null && (sensorGap <= 0 || sensorGap > gestures.maxSampleGapMs))) {
        resetImuInput();
      }
    }
    const previousGy = lastSample?.gy;
    lastSample = sample;

    // Même verrou au démarrage et après chaque décision, y compris un geste rejeté.
    if (phase === 'neutral') {
      if (ax <= gestures.neutralAxG && Math.abs(gy) <= gestures.neutralMaxGyDps) {
        neutralSince ??= now;
        if (now - neutralSince >= gestures.neutralHoldMs) phase = 'armed';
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

    // Ne jamais mettre une action IMU en attente pour l'atterrissage.
    if (!isGrounded() || now - startedAt > gestures.maxGestureMs) return resetImuInput();
    peakAx = Math.max(peakAx, ax);
    if (peakAx >= gestures.kneeAxG) {
      resetImuInput();
      onJump();
      return;
    }

    // Le seuil du squat est aussi traversé par la montée de genou.
    if (peakAx >= gestures.squatAxG && gy <= gestures.returnGyDps
      && peakAx - ax >= gestures.peakDropG) {
      resetImuInput();
      onSlide();
      return;
    }
    if (ax <= gestures.neutralAxG && Math.abs(gy) <= gestures.neutralMaxGyDps) {
      resetImuInput();
    }
  }

  return { updateImuInput, resetImuInput };
}
