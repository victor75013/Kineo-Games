/* --------------------------------------------------
   Fichier : src/modes/runner/entities/ObstacleMesh.js
   Rôle    : Création et assemblage des formes 3D d'obstacles
   Qui le modifie : Direction Artistique 3D / Modeleur Runner
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';

export function createObstacleMaterials() {
  return {
    matRed: new THREE.MeshLambertMaterial({ color: RUNNER_THEME.obstacles.low }),
    matOrange: new THREE.MeshLambertMaterial({ color: RUNNER_THEME.obstacles.high }),
    matDark: new THREE.MeshLambertMaterial({ color: RUNNER_THEME.obstacles.block }),
    matPost: new THREE.MeshLambertMaterial({ color: RUNNER_THEME.obstacles.post })
  };
}

export function buildObstacleMesh(type, materials) {
  const group = new THREE.Group();
  let hitbox;

  if (type === 'low') {
    const lowCfg = RUNNER_CONFIG.obstacles.low;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...lowCfg.geo), materials.matRed);
    mesh.position.y = lowCfg.posY;
    group.add(mesh);
    hitbox = { minY: lowCfg.minY, maxY: lowCfg.maxY, hz: lowCfg.hz, hx: lowCfg.hx };
  } else if (type === 'high') {
    const highCfg = RUNNER_CONFIG.obstacles.high;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(...highCfg.barGeo), materials.matOrange);
    bar.position.y = highCfg.barPosY;
    group.add(bar);
    for (const x of highCfg.postPositionsX) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(...highCfg.postGeo), materials.matPost);
      post.position.set(x, highCfg.postPosY, 0);
      group.add(post);
    }
    hitbox = { minY: highCfg.minY, maxY: highCfg.maxY, hz: highCfg.hz, hx: highCfg.hx };
  } else {
    const blockCfg = RUNNER_CONFIG.obstacles.block;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...blockCfg.geo), materials.matDark);
    mesh.position.y = blockCfg.posY;
    group.add(mesh);
    hitbox = { minY: blockCfg.minY, maxY: blockCfg.maxY, hz: blockCfg.hz, hx: blockCfg.hx };
  }

  return { mesh: group, hitbox };
}

