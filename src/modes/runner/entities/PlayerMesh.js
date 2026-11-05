/* --------------------------------------------------
   Fichier : src/modes/runner/entities/PlayerMesh.js
   Rôle    : Création et assemblage du modèle 3D du joueur (forme & matériaux uniquement)
   Qui le modifie : Direction Artistique 3D / Modeleur Runner
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';

export function createPlayerMesh() {
  const root = new THREE.Group();
  const rig = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(...RUNNER_CONFIG.player.bodyDimensions),
    new THREE.MeshLambertMaterial({ color: RUNNER_THEME.player.body })
  );
  body.position.y = RUNNER_CONFIG.player.bodyPositionY;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(
      RUNNER_CONFIG.player.headRadius,
      RUNNER_CONFIG.player.headSegments,
      RUNNER_CONFIG.player.headSegments
    ),
    new THREE.MeshLambertMaterial({ color: RUNNER_THEME.player.head })
  );
  head.position.y = RUNNER_CONFIG.player.headPositionY;

  rig.add(body, head);
  root.add(rig);

  return { root, rig };
}

