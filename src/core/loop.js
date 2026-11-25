/* --------------------------------------------------
   Fichier : src/core/loop.js
   Rôle    : Boucle d'animation principale (neutre, indépendante des modes)
   Qui le modifie : Développeur Outils / Moteur de jeu
-------------------------------------------------- */

import * as THREE from './three.js';

export function startEngineLoop({ renderer, scene, camera, getActiveMode }) {
  const clock = new THREE.Clock();

  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05);

    const activeMode = getActiveMode();
    if (activeMode && activeMode.update) {
      activeMode.update(dt);
    }

    renderer.render(scene, camera);
  }

  loop();
}
