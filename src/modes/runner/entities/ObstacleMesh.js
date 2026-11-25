/* --------------------------------------------------
   Fichier : src/modes/runner/entities/ObstacleMesh.js
   Rôle    : Création et assemblage des formes 3D d'obstacles
   Qui le modifie : Direction Artistique 3D / Modeleur Runner
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';

const stripeGeometry = new THREE.PlaneGeometry(0.16, 0.7);

export function createObstacleMaterials() {
  return {
    matRed: new THREE.MeshLambertMaterial({ color: RUNNER_THEME.obstacles.low }),
    matOrange: new THREE.MeshLambertMaterial({ color: RUNNER_THEME.obstacles.high }),
    matDark: new THREE.MeshLambertMaterial({ color: RUNNER_THEME.obstacles.block }),
    matPost: new THREE.MeshLambertMaterial({ color: RUNNER_THEME.obstacles.post }),
    matStripe: new THREE.MeshLambertMaterial({ color: RUNNER_THEME.obstacles.stripe })
  };
}

function addBarrierStripes(group, material, y, depth) {
  for (const x of [-0.25, 0.03, 0.31]) {
    const stripe = new THREE.Mesh(stripeGeometry, material);
    stripe.position.set(x, y, depth / 2 + 0.005);
    stripe.rotation.z = -Math.PI / 5;
    group.add(stripe);
  }
}

export function buildObstacleMesh(type, materials) {
  const group = new THREE.Group();
  let hitbox;

  if (type === 'low') {
    const lowCfg = RUNNER_CONFIG.obstacles.low;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...lowCfg.geo), materials.matRed);
    mesh.position.y = lowCfg.posY;
    group.add(mesh);
    addBarrierStripes(group, materials.matStripe, lowCfg.posY, lowCfg.geo[2]);
    hitbox = { minY: lowCfg.minY, maxY: lowCfg.maxY, hz: lowCfg.hz, hx: lowCfg.hx };
  } else if (type === 'high') {
    const highCfg = RUNNER_CONFIG.obstacles.high;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(...highCfg.barGeo), materials.matOrange);
    bar.position.y = highCfg.barPosY;
    group.add(bar);
    addBarrierStripes(group, materials.matStripe, highCfg.barPosY, highCfg.barGeo[2]);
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

