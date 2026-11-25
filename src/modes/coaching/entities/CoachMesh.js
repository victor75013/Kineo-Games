/* --------------------------------------------------
   Fichier : src/modes/coaching/entities/CoachMesh.js
   Rôle    : Création et assemblage du personnage 3D de coaching
   Qui le modifie : Direction Artistique 3D / Modeleur Coaching
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { COACHING_CONFIG } from '../config/config.js';
import { COACHING_THEME } from '../theme/theme.js';

export function createCoachMesh() {
  const character = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(...COACHING_CONFIG.character.bodyDimensions),
    new THREE.MeshLambertMaterial({ color: COACHING_THEME.character.body })
  );
  body.position.y = COACHING_CONFIG.character.bodyPositionY;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(
      COACHING_CONFIG.character.headRadius,
      COACHING_CONFIG.character.headSegments,
      COACHING_CONFIG.character.headSegments
    ),
    new THREE.MeshLambertMaterial({ color: COACHING_THEME.character.head })
  );
  head.position.y = COACHING_CONFIG.character.headPositionY;

  character.add(body, head);
  character.position.set(...COACHING_CONFIG.character.initialPosition);
  character.visible = false;

  return character;
}

