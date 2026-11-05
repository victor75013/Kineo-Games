/* --------------------------------------------------
   Fichier : src/modes/coaching/lights/lights.js
   Rôle    : Éclairage de la scène 3D pour le mode Coaching
   Qui le modifie : Direction Artistique 3D Coaching
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';

export const COACHING_LIGHTS_CONFIG = {
  hemisphere: {
    sky: 0xffffff,
    ground: 0x445566,
    intensity: 0.95
  },
  directional: {
    color: 0xffffff,
    intensity: 0.85,
    position: [5, 10, 5]
  }
};

export function setupCoachingLights(scene) {
  const hemi = new THREE.HemisphereLight(
    COACHING_LIGHTS_CONFIG.hemisphere.sky,
    COACHING_LIGHTS_CONFIG.hemisphere.ground,
    COACHING_LIGHTS_CONFIG.hemisphere.intensity
  );
  const sun = new THREE.DirectionalLight(
    COACHING_LIGHTS_CONFIG.directional.color,
    COACHING_LIGHTS_CONFIG.directional.intensity
  );
  sun.position.set(...COACHING_LIGHTS_CONFIG.directional.position);

  let isAdded = false;

  return {
    enable() {
      if (!isAdded) {
        scene.add(hemi, sun);
        isAdded = true;
      }
    },
    disable() {
      if (isAdded) {
        scene.remove(hemi, sun);
        isAdded = false;
      }
    }
  };
}

