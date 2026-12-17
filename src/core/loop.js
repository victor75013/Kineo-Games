/* --------------------------------------------------
   Fichier : src/core/loop.js
   Rôle    : Boucle d'animation principale (neutre, indépendante des modes)
   Qui le modifie : Développeur Outils / Moteur de jeu
-------------------------------------------------- */

import * as THREE from './three.js';

export function startEngineLoop({ renderer, scene, camera, getActiveMode, adjustRenderScale, updateShadowCadence }) {
  const clock = new THREE.Clock();
  let needsRender = true;
  let previousMode = null;

  let contextLost = false;
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    getActiveMode()?.pause?.();
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    needsRender = true;
  });

  function loop() {
    requestAnimationFrame(loop);
    const frameTime = clock.getDelta();

    const activeMode = getActiveMode();
    if (activeMode && activeMode.update) {
      activeMode.update(Math.min(frameTime, 0.05), frameTime);
    }

    if (contextLost) return;
    const paused = activeMode?.isPaused?.();
    const sample = activeMode && activeMode === previousMode && !paused && !document.hidden;
    const resized = adjustRenderScale(sample ? Math.min(frameTime, 0.25) : 0);
    if ((activeMode && !paused) || needsRender || resized || activeMode !== previousMode) {
      updateShadowCadence(activeMode?.isPlaying?.());
      renderer.render(scene, camera);
    }
    needsRender = false;
    previousMode = activeMode;
  }

  loop();
}
