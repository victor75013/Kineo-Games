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

const defaultShadow = {
  target: [0, 0, -14],
  size: 1024,
  camera: { left: -17, right: 17, top: 25, bottom: -16, near: 1, far: 64 }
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
  sun.castShadow = true;
  sun.shadow.normalBias = 0.035;
  let shadowProfile;
  function setShadowProfile(profile) {
    if (profile === shadowProfile) return;
    shadowProfile = profile;
    sun.target.position.set(...profile.target);
    if (sun.shadow.mapSize.x !== profile.size) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(profile.size, profile.size);
    }
    Object.assign(sun.shadow.camera, profile.camera);
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.needsUpdate = true;
  }
  setShadowProfile(defaultShadow);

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

  return {
    setAppearanceFill,
    setLighting({ hemisphere, directional } = RUNNER_LIGHTS_CONFIG) {
      hemi.color.setHex(hemisphere.sky);
      hemi.groundColor.setHex(hemisphere.ground);
      hemi.intensity = hemisphere.intensity;
      sun.color.setHex(directional.color);
      sun.intensity = directional.intensity;
      sun.position.set(...(directional.position ?? RUNNER_LIGHTS_CONFIG.directional.position));
      sun.castShadow = directional.shadows ?? true;
      setShadowProfile(directional.shadowProfile ?? defaultShadow);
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

