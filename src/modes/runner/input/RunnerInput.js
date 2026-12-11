/* --------------------------------------------------
   Fichier : src/modes/runner/input/RunnerInput.js
   Rôle    : Écoute des touches du clavier pour le mode Endless Runner
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

const TILT_TRIGGER_DEG = 15;
const TILT_NEUTRAL_DEG = 7;
const LANE_CONFIRM_MS = 140;
const PITCH_TRIGGER_DEG = 20;
const VERTICAL_ACCEL_TRIGGER_G = 0.35;
const JUMP_ACCEL_TRIGGER_G = 0.28;
const VERTICAL_ACCEL_NEUTRAL_G = 0.12;
const VERTICAL_REARM_MS = 140;
const VERTICAL_COOLDOWN_MS = 450;
const YAW_JUMP_RATIO = 0.5;
const YAW_MIN_JUMP_DEG = 10;
const YAW_REARM_DEG = 5;
const PITCH_LIFT_WINDOW_MS = 450;
const PITCH_LIFT_TRIGGER_DEG = 18;
const PITCH_LIFT_RELEASE_DEG = 13;
const PITCH_LIFT_HINT_DEG = 9;

function angleFrom(angle, neutral) {
  return ((angle - neutral + 540) % 360) - 180;
}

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

  let neutralSeen = false;
  let laneSince = null;
  let laneDirection = 0;
  let verticalReady = false;
  let verticalNeutralSince = null;
  let lastVerticalAction = -Infinity;
  let lastSample = null;
  let neutral = null;
  let yawArmed = true;
  const recentPitch = [];
  let liftPeak = null;
  return function updateImuInput() {
    const sample = getImuSample();
    if (!isActive() || !isPlaying() || !sample) {
      neutralSeen = false;
      laneSince = null;
      verticalReady = false;
      verticalNeutralSince = null;
      neutral = null;
      yawArmed = true;
      recentPitch.length = 0;
      liftPeak = null;
      lastSample = null;
      return;
    }
    if (sample === lastSample) return;
    lastSample = sample;
    const { yaw, verticalAccelerationG, receivedAt } = sample;
    if (!neutral || neutral.isTareActive !== sample.isTareActive) {
      neutral = sample;
      neutralSeen = true;
      laneSince = null;
      verticalReady = true;
      verticalNeutralSince = null;
      lastVerticalAction = -Infinity;
      yawArmed = true;
      recentPitch.length = 0;
      liftPeak = null;
    }
    const roll = angleFrom(sample.roll, neutral.roll);
    const pitch = sample.pitch - neutral.pitch;

    // Detect a quick rise from the current holding angle, even when it has drifted from zero.
    while (recentPitch.length && receivedAt - recentPitch[0].receivedAt > PITCH_LIFT_WINDOW_MS) {
      recentPitch.shift();
    }
    if (liftPeak !== null) {
      liftPeak = Math.max(liftPeak, pitch);
      if (liftPeak - pitch >= PITCH_LIFT_RELEASE_DEG) {
        liftPeak = null;
        recentPitch.length = 0;
      }
    }
    const pitchRise = recentPitch.reduce((rise, previous) => Math.max(rise, pitch - previous.pitch), 0);
    const pitchLift = liftPeak === null && pitchRise >= PITCH_LIFT_TRIGGER_DEG;
    recentPitch.push({ pitch, receivedAt });

    // Measure the signed rotation across the angular seam at ±180 degrees.
    const yawChange = angleFrom(yaw, neutral.yaw);
    if (Math.abs(yawChange) <= YAW_REARM_DEG) yawArmed = true;
    const yawJump = yawArmed && yawChange >= Math.max(YAW_MIN_JUMP_DEG, Math.abs(neutral.yaw) * YAW_JUMP_RATIO);
    const atRest = !yawJump && !pitchLift && Math.abs(pitch) <= TILT_NEUTRAL_DEG &&
      Math.abs(verticalAccelerationG) <= VERTICAL_ACCEL_NEUTRAL_G;
    if (atRest) {
      verticalNeutralSince ??= receivedAt;
      if (receivedAt - verticalNeutralSince >= VERTICAL_REARM_MS) verticalReady = true;
    } else {
      verticalNeutralSince = null;
    }
    const pitchTrigger = Math.abs(pitch) >= PITCH_TRIGGER_DEG && (pitch < 0 || liftPeak === null);
    const direction = pitchLift ? 1 : !verticalReady ? 0
      : yawJump ? 1 : pitchTrigger ? Math.sign(pitch)
        : verticalAccelerationG >= JUMP_ACCEL_TRIGGER_G ? 1
          : verticalAccelerationG <= -VERTICAL_ACCEL_TRIGGER_G ? -1 : 0;
    if (direction && receivedAt - lastVerticalAction >= VERTICAL_COOLDOWN_MS) {
      if (yawJump) yawArmed = false;
      verticalReady = false;
      lastVerticalAction = receivedAt;
      laneSince = null;
      neutralSeen = false;
      if (direction > 0) {
        if (pitch >= PITCH_TRIGGER_DEG || pitchLift) liftPeak = pitch;
        onJump();
      } else {
        onSlide();
      }
      return;
    }

    // Let the vertical gesture resolve before committing a sideways tilt.
    const lifting = liftPeak !== null || pitchRise >= PITCH_LIFT_HINT_DEG ||
      verticalAccelerationG >= 0.20 || receivedAt - lastVerticalAction < VERTICAL_COOLDOWN_MS;
    if (lifting) {
      laneSince = null;
      neutralSeen = false;
      return;
    }
    if (Math.abs(roll) <= TILT_NEUTRAL_DEG) neutralSeen = true;
    if (!neutralSeen || Math.abs(roll) < TILT_TRIGGER_DEG) {
      laneSince = null;
      return;
    }
    const side = Math.sign(roll);
    if (laneSince === null || laneDirection !== side) {
      laneSince = receivedAt;
      laneDirection = side;
    } else if (receivedAt - laneSince >= LANE_CONFIRM_MS) {
      laneSince = null;
      neutralSeen = false;
      if (side < 0) onLeft();
      else onRight();
    }
  };
}

