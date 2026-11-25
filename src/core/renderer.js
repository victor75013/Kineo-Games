/* --------------------------------------------------
   Fichier : src/core/renderer.js
   Rôle    : Initialisation de la scène Three.js, du WebGLRenderer et redimensionnement
   Qui le modifie : Développeur Outils / Rendu Neutre
-------------------------------------------------- */

import * as THREE from './three.js';

export function createRenderer() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 200);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  renderer.setSize(window.innerWidth, window.innerHeight);
  let renderScale = 1;
  function applyRenderScale() {
    const viewportPixels = window.innerWidth * window.innerHeight;
    const pixelRatio = Math.min(window.devicePixelRatio, 2, Math.sqrt(3_000_000 / viewportPixels));
    renderer.setPixelRatio(pixelRatio * renderScale);
  }
  applyRenderScale();
  document.body.appendChild(renderer.domElement);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    applyRenderScale();
  });

  let sampleTime = 0;
  let sampleFrames = 0;
  function adjustRenderScale(frameTime) {
    sampleTime += frameTime;
    sampleFrames++;
    if (sampleTime < 2) return;

    const average = sampleTime / sampleFrames;
    sampleTime = 0;
    sampleFrames = 0;
    const nextScale = average > 1 / 47 ? Math.max(0.65, renderScale - 0.1)
      : average < 1 / 58 ? Math.min(1, renderScale + 0.05)
      : renderScale;
    if (nextScale === renderScale) return;
    renderScale = nextScale;
    applyRenderScale();
  }

  let refreshShadows = true;
  function updateShadowCadence(isPlaying) {
    if (!isPlaying || renderScale > 0.8) {
      renderer.shadowMap.autoUpdate = true;
      refreshShadows = true;
      return;
    }
    renderer.shadowMap.autoUpdate = refreshShadows;
    refreshShadows = !refreshShadows;
  }

  return { scene, camera, renderer, adjustRenderScale, updateShadowCadence };
}

