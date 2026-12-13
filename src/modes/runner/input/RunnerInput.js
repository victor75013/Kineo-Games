/* --------------------------------------------------
   Fichier : src/modes/runner/input/RunnerInput.js
   Rôle    : Écoute des touches du clavier pour le mode Endless Runner
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

const GY_GESTURE_TRIGGER_DPS = 200;
const VERTICAL_GESTURE_COOLDOWN_MS = 450;

export function registerRunnerInput({
  getImuSample = () => null,
  isActive = () => true,
  isPlaying,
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

  let lastSample = null;
  let lastTareState = null;
  let previousGy = null;
  let lastVerticalActionAt = -Infinity;
  return function updateImuInput() {
    const sample = getImuSample();
    if (!isActive() || !isPlaying() || !sample) {
      lastSample = null;
      lastTareState = null;
      previousGy = null;
      lastVerticalActionAt = -Infinity;
      return;
    }
    if (sample === lastSample) return;
    lastSample = sample;
    const { receivedAt } = sample;
    if (lastTareState === null || lastTareState !== sample.isTareActive) {
      lastTareState = sample.isTareActive;
      previousGy = Number.isFinite(sample.gy) ? sample.gy : null;
    }

    const gy = Number.isFinite(sample.gy) ? sample.gy : null;
    const jumpTriggered = gy !== null && gy >= GY_GESTURE_TRIGGER_DPS &&
      (previousGy === null || previousGy < GY_GESTURE_TRIGGER_DPS);
    const slideTriggered = gy !== null && gy <= -GY_GESTURE_TRIGGER_DPS &&
      (previousGy === null || previousGy > -GY_GESTURE_TRIGGER_DPS);
    previousGy = gy;

    if ((jumpTriggered || slideTriggered) &&
        receivedAt - lastVerticalActionAt >= VERTICAL_GESTURE_COOLDOWN_MS) {
      lastVerticalActionAt = receivedAt;
      if (jumpTriggered) {
        onJump();
      } else {
        onSlide();
      }
      return;
    }
  };
}

