/* --------------------------------------------------
   Fichier : src/modes/runner/camera/camera.js
   Rôle    : Configuration et mise à jour de la caméra du Runner
   Qui le modifie : Direction Artistique 3D Runner
-------------------------------------------------- */

export const RUNNER_CAMERA_CONFIG = {
  fov: 70,
  near: 0.1,
  far: 200,
  height: 3.25,
  distanceZ: 5.9,
  followLerp: 0.1,
  playerFollowMultiplier: 0.6,
  lookAtMultiplierX: 0.4,
  lookAtY: 1.2,
  lookAtZ: -10
};

// Shift the optical centre instead of pointing the lens away from the runner.
// The off-axis projection keeps the horizon level and the road symmetrical.
export function setRunnerFraming(camera, shift = 0) {
  const offset = shift * camera.getFilmWidth();
  if (camera.filmOffset === offset) return;
  camera.filmOffset = offset;
  camera.updateProjectionMatrix();
}

export function updateRunnerCamera(camera, playerX, heightAt, offsetAt, dt = 1 / 60) {
  const { height, distanceZ, lookAtY, lookAtZ } = RUNNER_CAMERA_CONFIG;
  setRunnerFraming(camera);
  const followX = playerX * RUNNER_CAMERA_CONFIG.playerFollowMultiplier + offsetAt(distanceZ);
  camera.position.x += (followX - camera.position.x) * (1 - (1 - RUNNER_CAMERA_CONFIG.followLerp) ** (dt * 60));
  camera.position.set(camera.position.x, height + heightAt(distanceZ) * 0.6, distanceZ);
  camera.lookAt(playerX * RUNNER_CAMERA_CONFIG.lookAtMultiplierX + offsetAt(lookAtZ), lookAtY + heightAt(lookAtZ), lookAtZ);
}

const ease = t => t * t * t * (10 + t * (6 * t - 15));
const mix = (a, b, t) => a + (b - a) * t;

export function updateRunnerAppearanceCamera(camera, progress = 0, approach = 1) {
  const { height, distanceZ, lookAtY, lookAtZ } = RUNNER_CAMERA_CONFIG;
  const stacked = camera.aspect <= 1;
  const departure = ease(progress);
  const arrival = approach * approach * (3 - 2 * approach);
  const preview = arrival * (1 - departure);
  const distance = stacked ? 3.85 : 3.62;
  const eye = stacked ? 1.75 : 1.52;
  const portraitPitch = Math.atan2(stacked ? -.77 : -.38, distance);
  const x = -(stacked ? .32 : .95) * (1 - arrival) ** 2
    + (stacked ? .12 : .38) * Math.sin(Math.PI * departure);
  const y = mix(2.9, eye, arrival) + (height - eye) * departure;
  const z = mix(14.4, distance, arrival) + (distanceZ - distance) * departure;
  camera.position.set(x, y, z);

  // Blend viewing angles, not target depths. A distant look-at point would
  // otherwise pull the camera abruptly upward as soon as the runner turns.
  const pitch = mix(Math.atan2(1.25, 14.4), portraitPitch, arrival)
    + departure * (Math.atan2(lookAtY - height, distanceZ - lookAtZ) - portraitPitch);
  const halfField = Math.tan(camera.fov * Math.PI / 360);
  const rise = stacked ? Math.atan(halfField * .34) * preview : 0;
  const shift = stacked ? 0 : Math.min(.18 * camera.aspect, .255);
  setRunnerFraming(camera, shift * 2 * halfField * preview);
  const yaw = Math.atan2(-x, z);
  camera.lookAt(x + Math.sin(yaw), y + Math.tan(pitch - rise), z - Math.cos(yaw));
}
