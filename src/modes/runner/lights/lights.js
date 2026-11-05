/* --------------------------------------------------
   Fichier : src/modes/runner/lights/lights.js
   Rôle    : Éclairage de la scène 3D pour le mode Endless Runner
   Qui le modifie : Direction Artistique 3D Runner
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';

export const RUNNER_LIGHTS_CONFIG = {
  hemisphere: {
    sky: 0xffffff,
    ground: 0x445566,
    intensity: 0.9
  },
  directional: {
    color: 0xffffff,
    intensity: 0.8,
    position: [5, 10, 5]
  }
};

export function setupRunnerLights(scene) {
  const hemi = new THREE.HemisphereLight(
    RUNNER_LIGHTS_CONFIG.hemisphere.sky,
    RUNNER_LIGHTS_CONFIG.hemisphere.ground,
    RUNNER_LIGHTS_CONFIG.hemisphere.intensity
  );
  const sun = new THREE.DirectionalLight(
    RUNNER_LIGHTS_CONFIG.directional.color,
    RUNNER_LIGHTS_CONFIG.directional.intensity
  );
  sun.position.set(...RUNNER_LIGHTS_CONFIG.directional.position);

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

