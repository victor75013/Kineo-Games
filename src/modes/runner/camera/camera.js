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

export function updateRunnerCamera(camera, playerX, heightAt, offsetAt) {
  const { height, distanceZ, lookAtY, lookAtZ } = RUNNER_CAMERA_CONFIG;
  const followX = playerX * RUNNER_CAMERA_CONFIG.playerFollowMultiplier + offsetAt(distanceZ);
  camera.position.x += (followX - camera.position.x) * RUNNER_CAMERA_CONFIG.followLerp;
  camera.position.set(camera.position.x, height + heightAt(distanceZ) * 0.6, distanceZ);
  camera.lookAt(playerX * RUNNER_CAMERA_CONFIG.lookAtMultiplierX + offsetAt(lookAtZ), lookAtY + heightAt(lookAtZ), lookAtZ);
}

export function updateRunnerAppearanceCamera(camera, progress = 0, approach = 1) {
  const blend = progress * progress * (3 - 2 * progress);
  const portrait = camera.aspect < 1;
  const previewDistance = portrait ? 4.2 : 3.15;
  const previewTargetY = portrait ? 0.48 : 0.95;
  // Ease the dolly at both ends. The small lateral arc separates nearby pillars
  // from the distant canopy while keeping the player on the optical axis.
  const travel = 1 - approach * approach * (3 - 2 * approach);
  const side = (portrait ? 0.32 : 0.95) * travel * travel;
  const cameraY = 2.15 + (RUNNER_CAMERA_CONFIG.height - 2.15) * blend;
  const cameraZ = previewDistance + (RUNNER_CAMERA_CONFIG.distanceZ - previewDistance) * blend;
  const targetY = previewTargetY + (RUNNER_CAMERA_CONFIG.lookAtY - previewTargetY) * blend;
  camera.position.set(-side, cameraY + .75 * travel, cameraZ + (14.4 - cameraZ) * travel);
  camera.lookAt(0, targetY + (4.15 - targetY) * travel, RUNNER_CAMERA_CONFIG.lookAtZ * blend);
}
