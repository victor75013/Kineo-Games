/* --------------------------------------------------
   Fichier : src/core/renderer.js
   Rôle    : Initialisation de la scène Three.js, du WebGLRenderer et redimensionnement
   Qui le modifie : Développeur Outils / Rendu Neutre
-------------------------------------------------- */

import * as THREE from './three.js';

export function createRenderer() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 200);
  const lowEndHardware = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
    (navigator.deviceMemory && navigator.deviceMemory <= 4);
  const maxPixels = lowEndHardware ? 1_800_000 : 3_000_000;
  const renderer = new THREE.WebGLRenderer({ antialias: !lowEndHardware });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  let renderScale = 1;
  let resizePending = false;
  const size = new THREE.Vector2();
  function applyRenderScale() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const pixelRatio = Math.min(window.devicePixelRatio, 2, Math.sqrt(maxPixels / (width * height)));
    const ratio = pixelRatio * renderScale;
    const canvas = renderer.domElement;
    renderer.getSize(size);
    if (size.x === width && size.y === height && renderer.getPixelRatio() === ratio
        && canvas.style.width) return false;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setDrawingBufferSize(width, height, ratio);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    return true;
  }
  applyRenderScale();
  document.body.appendChild(renderer.domElement);

  // Resize only before drawing. Changing either canvas dimension clears its pixels.
  window.addEventListener('resize', () => { resizePending = true; });

  let sampleTime = 0;
  let sampleFrames = 0;
  function adjustRenderScale(frameTime) {
    if (resizePending) {
      resizePending = false;
      sampleTime = sampleFrames = 0;
      return applyRenderScale();
    }
    if (!frameTime) return false;
    sampleTime += frameTime;
    sampleFrames++;
    if (sampleTime < 2) return false;

    const average = sampleTime / sampleFrames;
    sampleTime = 0;
    sampleFrames = 0;
    const nextScale = average > 1 / 47 ? Math.max(0.5, renderScale - 0.1)
      : average < 1 / 58 ? Math.min(1, renderScale + 0.05)
      : renderScale;
    if (nextScale === renderScale) return false;
    renderScale = nextScale;
    return applyRenderScale();
  }

  let refreshShadows = true;
  function updateShadowCadence(isPlaying) {
    renderer.shadowMap.enabled = renderScale > 0.7;
    if (!renderer.shadowMap.enabled) return;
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

