/* --------------------------------------------------
   Fichier : src/modes/coaching/entities/CoachMesh.js
   Rôle    : Création et assemblage du personnage 3D de coaching
   Qui le modifie : Direction Artistique 3D / Modeleur Coaching
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { COACHING_CONFIG } from '../config/config.js';
import { getRunnerCharacter } from '../../runner/theme/wardrobe.js';

export function createCoachMesh() {
  const character = new THREE.Group();
  const { spriteSize, feetBaseline, initialPosition } = COACHING_CONFIG.character;
  const atlas = new THREE.TextureLoader().load(
    new URL('../../../../assets/art/runner-appearance-presets.png', import.meta.url).href
  );
  atlas.repeat.set(.5, .5);

  const sprite = new THREE.Mesh(
    new THREE.PlaneGeometry(spriteSize, spriteSize),
    new THREE.MeshBasicMaterial({ map: atlas, transparent: true, alphaTest: .2 })
  );
  sprite.position.y = spriteSize * (feetBaseline - .5);
  character.add(sprite);
  character.position.set(...initialPosition);
  character.visible = false;

  return {
    root: character,
    refreshOutfit() {
      const index = getRunnerCharacter();
      atlas.offset.set((index % 2) * .5, index < 2 ? .5 : 0);
    }
  };
}

