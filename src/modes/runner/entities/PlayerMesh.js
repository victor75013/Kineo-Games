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
  const [width, height, depth] = RUNNER_CONFIG.player.bodyDimensions;

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(width, height * 0.55, depth),
    new THREE.MeshLambertMaterial({ color: RUNNER_THEME.player.body })
  );
  body.position.y = RUNNER_CONFIG.player.bodyPositionY + height * 0.225;

  const legs = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.86, height * 0.45, depth * 0.86),
    new THREE.MeshLambertMaterial({ color: RUNNER_THEME.player.pants })
  );
  legs.position.y = RUNNER_CONFIG.player.bodyPositionY - height * 0.275;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(
      RUNNER_CONFIG.player.headRadius,
      RUNNER_CONFIG.player.headSegments,
      RUNNER_CONFIG.player.headSegments
    ),
    new THREE.MeshLambertMaterial({ color: RUNNER_THEME.player.head })
  );
  head.position.y = RUNNER_CONFIG.player.headPositionY;

  const hair = new THREE.Mesh(
    new THREE.IcosahedronGeometry(RUNNER_CONFIG.player.headRadius * 0.92, 1),
    new THREE.MeshLambertMaterial({ color: RUNNER_THEME.player.hair })
  );
  hair.position.copy(head.position);
  hair.position.y += 0.08;
  hair.position.z += 0.045;

  rig.add(legs, body, head, hair);
  root.add(rig);

  return { root, rig };
}

