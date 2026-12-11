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

  function loop() {
    requestAnimationFrame(loop);
    const frameTime = clock.getDelta();

    const activeMode = getActiveMode();
    if (activeMode && activeMode.update) {
      activeMode.update(Math.min(frameTime, 0.05), frameTime);
    }

    if (activeMode || needsRender) {
      updateShadowCadence(activeMode?.isPlaying?.());
      renderer.render(scene, camera);
    }
    if (activeMode && activeMode === previousMode && !document.hidden) {
      adjustRenderScale(Math.min(frameTime, 0.25));
    }
    needsRender = Boolean(activeMode);
    previousMode = activeMode;
  }

  loop();
}
