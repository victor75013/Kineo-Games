/* --------------------------------------------------
   Fichier : src/modes/runner/lights/lights.js
   Rôle    : Éclairage de la scène 3D pour le mode Endless Runner
   Qui le modifie : Direction Artistique 3D Runner
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';

export const RUNNER_LIGHTS_CONFIG = {
  hemisphere: {
    sky: 0xd6f2e9,
    ground: 0x6b704b,
    intensity: 0.77
  },
  directional: {
    color: 0xffe4ac,
    intensity: 1.15,
    position: [-19, 28, 1]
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
  sun.target.position.set(0, 0, -14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -17, right: 17, top: 25, bottom: -16, near: 1, far: 64
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.035;

  let isAdded = false;
  const appearanceFill = new THREE.PointLight(0xf8f3e9, 0, 5.8, 1);
  appearanceFill.position.set(0, 2.35, 2.35);
  let hasAppearanceFill = false;

  function setAppearanceFill(strength) {
    const enabled = strength > 0;
    appearanceFill.intensity = strength * 1.05;
    if (enabled === hasAppearanceFill) return;
    hasAppearanceFill = enabled;
    if (enabled) scene.add(appearanceFill);
    else scene.remove(appearanceFill);
  }

  const source = new THREE.Color();
  return {
    setAppearanceFill,
    setLighting(to = RUNNER_LIGHTS_CONFIG, from = to, t = 1) {
      const { hemisphere, directional } = to;
      const mix = THREE.MathUtils.lerp;
      hemi.color.setHex(hemisphere.sky).lerp(source.setHex(from.hemisphere.sky),1-t);
      hemi.groundColor.setHex(hemisphere.ground).lerp(source.setHex(from.hemisphere.ground),1-t);
      hemi.intensity = mix(from.hemisphere.intensity,hemisphere.intensity,t);
      sun.color.setHex(directional.color).lerp(source.setHex(from.directional.color),1-t);
      sun.intensity = mix(from.directional.intensity,directional.intensity,t);
      const start = from.directional.position ?? RUNNER_LIGHTS_CONFIG.directional.position;
      const end = directional.position ?? RUNNER_LIGHTS_CONFIG.directional.position;
      sun.position.set(mix(start[0],end[0],t),mix(start[1],end[1],t),mix(start[2],end[2],t));
      sun.castShadow = directional.shadows ?? true;
    },
    enable() {
      if (!isAdded) {
        scene.add(hemi, sun, sun.target);
        isAdded = true;
      }
    },
    disable() {
      setAppearanceFill(0);
      if (isAdded) {
        scene.remove(hemi, sun, sun.target);
        isAdded = false;
      }
    }
  };
}

