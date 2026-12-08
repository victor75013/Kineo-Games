/* --------------------------------------------------
   Fichier : src/modes/runner/entities/ObstacleMesh.js
   Rôle    : Création et assemblage des formes 3D d'obstacles
   Qui le modifie : Direction Artistique 3D / Modeleur Runner
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { getRunnerTexture } from '../theme/materials.js';

const stripeGeometry = new THREE.PlaneGeometry(0.16, 0.7);
const { high: barrier } = RUNNER_CONFIG.obstacles;
const barrierBeamGeometry = new THREE.BoxGeometry(...barrier.barGeo);
const barrierPostGeometry = new THREE.BoxGeometry(...barrier.postGeo);
const barrierBoltGeometry = new THREE.CircleGeometry(0.053, 8);
const [logWidth, logHeight, logDepth] = RUNNER_CONFIG.obstacles.low.geo;
const logGeometry = new THREE.CylinderGeometry(0.47, 0.5, logWidth, 9);
logGeometry.rotateZ(Math.PI / 2);
logGeometry.scale(1, logHeight * 0.78, logDepth * 0.94);

const bindingGeometry = new THREE.CylinderGeometry(0.5, 0.5, 0.09, 9);
bindingGeometry.rotateZ(Math.PI / 2);
bindingGeometry.scale(1, logHeight * 0.83, logDepth);
const logSupportGeometry = new THREE.BoxGeometry(0.23, logHeight * 0.32, logDepth);

const [stackWidth, stackHeight, stackDepth] = RUNNER_CONFIG.obstacles.block.geo;
const crateWidth = stackWidth / 2;
const crateHeight = stackHeight / 2;
const crateGeometry = new THREE.BoxGeometry(crateWidth - 0.025, crateHeight - 0.025, stackDepth);
const crateDetailGeometry = new THREE.PlaneGeometry(1, 1);

export function createObstacleMaterials(underwater = false) {
  const wood = underwater ? null : getRunnerTexture('wood');
  const palette = underwater ? RUNNER_THEME.tunnel.obstacles : RUNNER_THEME.obstacles;
  const material = (color, options = {}) => new THREE.MeshLambertMaterial({ color, ...options });
  return {
    low: palette.low.map(({ bark, cut, rope, bindingSpacing }) => {
      const end = material(cut);
      return { log: [material(bark, { map: wood, flatShading: true }), end, end], rope: material(rope), bindingSpacing };
    }),
    high: palette.high.map(style => ({
      beam: material(style.wood, { map: wood }), stripe: material(style.stripe), marks: style.marks
    })),
    block: palette.block.map(style => ({
      wood: material(style.wood, { map: wood }), trim: material(style.trim), ink: material(style.ink), mark: style.mark
    })),
    bolt: material(palette.barrierBolt),
    post: material(palette.post),
    pipe: underwater
  };
}

function buildCrate(style, braceMaterial, x, y) {
  const crate = new THREE.Group();
  crate.position.set(x, y, 0);
  crate.add(new THREE.Mesh(crateGeometry, style.wood));

  function addDetail(material, x, y, width, height, angle = 0, offset = 0.004) {
    const detail = new THREE.Mesh(crateDetailGeometry, material);
    detail.position.set(x, y, stackDepth / 2 + offset);
    detail.scale.set(width, height, 1);
    detail.rotation.z = angle;
    crate.add(detail);
  }

  const trim = 0.115;
  const edgeX = (crateWidth - 0.025 - trim) / 2;
  const edgeY = (crateHeight - 0.025 - trim) / 2;
  for (const side of [-1, 1]) {
    addDetail(style.trim, side * edgeX, 0, trim, edgeY * 2 - trim);
    addDetail(style.trim, 0, side * edgeY, edgeX * 2 + trim, trim);
    if (style.mark === 'cross') {
      addDetail(style.ink, 0, 0, 0.49, 0.10, side * Math.PI / 4, 0.008);
    } else if (style.mark === 'bars') {
      addDetail(style.ink, side * 0.105, 0, 0.105, 0.38, 0, 0.008);
    } else {
      addDetail(style.ink, 0, side * 0.135, 0.36, 0.105, -side * Math.PI / 4, 0.008);
    }
  }
  addDetail(braceMaterial, 0, 0, 1.16, 0.12, Math.PI / 4, 0.002);
  return crate;
}

function addBarrierStripes(group, style, y, depth) {
  for (const x of style.marks) {
    const stripe = new THREE.Mesh(stripeGeometry, style.stripe);
    stripe.position.set(x, y, depth / 2 + 0.005);
    stripe.rotation.z = -Math.PI / 5;
    group.add(stripe);
  }
}

export function buildObstacleMesh(type, materials, variant = 0) {
  const group = new THREE.Group();
  const style = materials[type][variant];
  let hitbox;

  if (type === 'low') {
    const lowCfg = RUNNER_CONFIG.obstacles.low;
    const log = new THREE.Mesh(logGeometry, style.log);
    const logY = lowCfg.maxY - logHeight * 0.415;
    log.position.y = logY;
    group.add(log);

    for (const x of [-logWidth * style.bindingSpacing, logWidth * style.bindingSpacing]) {
      const binding = new THREE.Mesh(bindingGeometry, style.rope);
      binding.position.set(x, logY, 0);
      const support = new THREE.Mesh(logSupportGeometry, materials.post);
      support.position.set(x, logHeight * 0.16, 0);
      group.add(binding, support);
    }
    if (materials.pipe) {
      for (const side of [-1, 1]) {
        const flange = new THREE.Mesh(bindingGeometry, materials.post);
        flange.position.set(side * (logWidth / 2 - 0.025), logY, 0);
        flange.scale.set(1, 1.15, 1.15);
        group.add(flange);
      }
    }

    hitbox = { minY: lowCfg.minY, maxY: lowCfg.maxY, hz: lowCfg.hz, hx: lowCfg.hx };
  } else if (type === 'high') {
    const highCfg = RUNNER_CONFIG.obstacles.high;
    const bar = new THREE.Mesh(barrierBeamGeometry, style.beam);
    bar.position.y = highCfg.barPosY;
    group.add(bar);
    addBarrierStripes(group, style, highCfg.barPosY, highCfg.barGeo[2]);
    for (const x of highCfg.postPositionsX) {
      const post = new THREE.Mesh(barrierPostGeometry, materials.post);
      post.position.set(x, highCfg.postPosY, 0);
      post.rotation.z = Math.sign(x) * 0.1;
      const bolt = new THREE.Mesh(barrierBoltGeometry, materials.bolt);
      bolt.position.set(0, highCfg.barPosY - highCfg.postPosY, highCfg.postGeo[2] / 2 + 0.004);
      post.add(bolt);
      group.add(post);
    }
    hitbox = { minY: highCfg.minY, maxY: highCfg.maxY, hz: highCfg.hz, hx: highCfg.hx };
  } else {
    const blockCfg = RUNNER_CONFIG.obstacles.block;
    const topCrate = buildCrate(style, materials.post, 0, crateHeight * 1.5);
    group.userData.topCrate = topCrate;
    group.add(
      buildCrate(style, materials.post, -crateWidth / 2, crateHeight / 2),
      buildCrate(style, materials.post, crateWidth / 2, crateHeight / 2),
      topCrate
    );
    hitbox = { minY: blockCfg.minY, maxY: blockCfg.maxY, hz: blockCfg.hz, hx: blockCfg.hx };
  }

  group.traverse(part => {
    if (part.geometry?.type === 'BoxGeometry' || part.geometry?.type === 'CylinderGeometry') {
      part.castShadow = true;
      part.receiveShadow = true;
    }
  });
  return { mesh: group, hitbox };
}

