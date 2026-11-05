/* --------------------------------------------------
   Fichier : src/modes/coaching/camera/camera.js
   Rôle    : Configuration et cadrage de la caméra pour le Coaching
   Qui le modifie : Direction Artistique 3D Coaching
-------------------------------------------------- */

export const COACHING_CAMERA_CONFIG = {
  fov: 70,
  near: 0.1,
  far: 200,
  position: [0, 2.4, 7],
  lookAt: [0, 1.4, -1.5]
};

export function setupCoachingCamera(camera) {
  camera.position.set(...COACHING_CAMERA_CONFIG.position);
  camera.lookAt(...COACHING_CAMERA_CONFIG.lookAt);
}

