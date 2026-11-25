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

export function updateRunnerCamera(camera, playerX) {
  camera.position.x += (playerX * RUNNER_CAMERA_CONFIG.playerFollowMultiplier - camera.position.x) * RUNNER_CAMERA_CONFIG.followLerp;
  camera.position.set(camera.position.x, RUNNER_CAMERA_CONFIG.height, RUNNER_CAMERA_CONFIG.distanceZ);
  camera.lookAt(playerX * RUNNER_CAMERA_CONFIG.lookAtMultiplierX, RUNNER_CAMERA_CONFIG.lookAtY, RUNNER_CAMERA_CONFIG.lookAtZ);
}

export function updateRunnerAppearanceCamera(camera) {
  camera.position.set(0, 2.15, 3.15);
  camera.lookAt(0, 0.95, 0);
}

