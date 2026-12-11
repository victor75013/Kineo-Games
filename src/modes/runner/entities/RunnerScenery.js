import * as THREE from '../../../core/three.js';
import { getRunnerTexture } from '../theme/materials.js';
import { checkPlayerObstacleCollision } from '../logic/CollisionLogic.js';
import { addSnowLayer, addSnowPatch } from './ScenerySnow.js';

const box = new THREE.BoxGeometry(1, 1, 1);
const towerWall = new THREE.CylinderGeometry(0.43, 0.5, 1, 8);
const round = new THREE.IcosahedronGeometry(1, 1);
const bowlGeometry = new THREE.CylinderGeometry(0.16, 0.095, 0.075, 10);
const santaHat = new THREE.ConeGeometry(1, 1, 12);
const roofShape = new THREE.Shape();
roofShape.moveTo(-0.5, 0);
roofShape.lineTo(0.5, 0);
roofShape.lineTo(0, 1);
roofShape.closePath();
const roof = new THREE.ExtrudeGeometry(roofShape, { depth: 1, bevelEnabled: false });
roof.translate(0, 0, -0.5);

let materials;
function getMaterials() {
  if (materials) return materials;
  const wood = getRunnerTexture('wood');
  const stone = getRunnerTexture('stone');
  const material = (color, map = null) => new THREE.MeshLambertMaterial({ color, map });
  materials = {
    stone: material(0x858578, stone),
    stoneTrim: material(0x9d9377, stone),
    wood: material(0x926339, wood),
    braces: material(0x563e2b, wood),
    roof: material(0x784c39, wood),
    dark: material(0x352f28),
    cloth: material(0xa65034),
    santaRed: material(0xbc232a),
    santaFur: material(0xfff3dd),
    santaGold: material(0xe4b14e),
    tapir: material(0x444139),
    polarFur: material(0xfff7e8),
    polarMuzzle: material(0xe8e3d8),
    penguinFeathers: material(0x242e3c),
    penguinBill: material(0xf5a548),
    saddle: material(0xb9ac8f),
    ears: material(0x6c5f50),
    uniform: material(0x616c42),
    helmet: material(0x424e36),
    skin: material(0xc59369),
    meal: material(0xe7be78)
  };
  return materials;
}

function piece(group, geometry, material, x, y, z, width, height, depth) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function buildCabinGuest(group, material, side) {
  const guest = new THREE.Group();
  guest.position.set(-side * 1.45, 0, 2.25);
  guest.rotation.y = -side * 0.42;
  const eating = side > 0;

  piece(guest, box, material.wood, 0, 0.49, 0, 0.67, 0.12, 0.59);
  for (const x of [-0.25, 0.25]) {
    piece(guest, box, material.braces, x, 0.22, 0, 0.095, 0.44, 0.46);
  }
  for (const x of [-0.13, 0.13]) {
    piece(guest, box, material.tapir, x, 0.58, 0.20, 0.21, 0.22, 0.46);
    piece(guest, box, material.tapir, x, 0.33, 0.42, 0.18, 0.43, 0.19);
    piece(guest, box, material.braces, x, 0.075, 0.49, 0.20, 0.15, 0.33);
  }
  piece(guest, box, eating ? material.cloth : material.uniform, 0, 0.88, 0.01, 0.46, 0.58, 0.30);
  piece(guest, round, material.skin, 0, 1.30, 0.06, 0.16, 0.20, 0.155);
  piece(guest, round, material.braces, 0, 1.43, 0.02, 0.17, 0.11, 0.16);
  piece(guest, box, material.skin, -0.23, 0.91, 0.15, 0.13, 0.22, 0.23).rotation.x = -0.55;
  group.add(guest);

  const costume = new THREE.Group();
  costume.position.copy(guest.position);
  costume.rotation.copy(guest.rotation);
  group.userData.snowLayer.add(costume);
  piece(costume, box, material.santaRed, 0, 0.88, 0.01, 0.49, 0.59, 0.33);
  piece(costume, box, material.santaFur, 0, 0.64, 0.01, 0.51, 0.08, 0.35);
  piece(costume, box, material.dark, 0, 0.76, 0.01, 0.51, 0.07, 0.35);
  piece(costume, box, material.santaGold, 0, 0.76, 0.20, 0.10, 0.085, 0.028);
  for (const x of [-0.13, 0.13]) {
    piece(costume, box, material.santaRed, x, 0.58, 0.20, 0.22, 0.23, 0.47);
  }
  piece(costume, round, material.santaFur, 0, 1.17, 0.19, 0.155, 0.18, 0.10);
  piece(costume, round, material.santaFur, 0, 1.43, 0.03, 0.19, 0.085, 0.18);
  piece(costume, santaHat, material.santaRed, 0.04, 1.61, 0.03, 0.165, 0.30, 0.15).rotation.z = -0.3;
  piece(costume, round, material.santaFur, 0.085, 1.76, 0.03, 0.065, 0.065, 0.065);

  if (eating) {
    const bowl = piece(guest, bowlGeometry, material.braces, -0.10, 0.73, 0.42, 1.3, 1, 1.3);
    piece(guest, round, material.meal, bowl.position.x, 0.77, 0.42, 0.17, 0.035, 0.17);
    const hand = new THREE.Group();
    hand.position.set(0.21, 1.03, 0.1);
    hand.rotation.x = 0.67;
    piece(hand, box, material.skin, -0.03, -0.025, 0.13, 0.13, 0.12, 0.26);
    piece(hand, box, material.wood, -0.10, 0.015, 0.30, 0.035, 0.035, 0.20);
    piece(hand, round, material.meal, -0.10, 0.015, 0.41, 0.04, 0.028, 0.055);
    guest.add(hand);
    group.userData.updateScenery = time => {
      const lift = Math.max(0, Math.sin(time * Math.PI * 0.72));
      hand.rotation.x = 0.67 - lift * lift * 1.09;
      hand.rotation.y = -0.18 - lift * 0.26;
    };
    return;
  }

  piece(guest, box, material.skin, 0.22, 1.04, 0.16, 0.13, 0.32, 0.13).rotation.x = -0.72;
  piece(guest, box, material.braces, 0.055, 1.24, 0.29, 0.046, 0.04, 0.22);
  piece(guest, bowlGeometry, material.braces, 0.055, 1.27, 0.40, 0.44, 1.35, 0.44);
  const puffs = Array.from({ length: 3 }, () => {
    const smoke = new THREE.MeshLambertMaterial({ color: 0xd8d9cd, transparent: true, opacity: 0.16, depthWrite: false });
    const puff = new THREE.Mesh(round, smoke);
    guest.add(puff);
    return puff;
  });
  group.userData.updateScenery = time => {
    puffs.forEach((puff, index) => {
      const rise = (time * 0.31 + index / puffs.length) % 1;
      const size = 0.045 + rise * 0.13;
      puff.position.set(0.055 + rise * 0.32, 1.34 + rise * 0.92, 0.4 + rise * 0.17);
      puff.scale.set(size, size * 0.78, size);
      puff.material.opacity = Math.sin(rise * Math.PI) * 0.22;
    });
  };
  group.userData.updateScenery(0);
}

function buildCabin(group, material, side) {
  piece(group, box, material.stone, 0, 0.24, 0, 4.25, 0.48, 3.25);
  piece(group, box, material.wood, 0, 1.62, 0, 3.8, 2.45, 2.9);
  piece(group, roof, material.roof, 0, 2.79, 0, 4.65, 1.2, 3.65);
  const snow = addSnowLayer(group);
  addSnowPatch(snow, 0, 3.99, 0, 0.27, 0.14, 1.68);
  for (const edge of [-1, 1]) {
    const angle = -edge * Math.atan2(1.2, 4.65 / 2);
    addSnowPatch(snow, edge * 0.92, 3.54, -0.18, 1.12, 0.12, 1.46, angle);
    addSnowPatch(snow, edge * 1.72, 3.12, 1.03, 0.62, 0.10, 0.67, angle);
  }
  piece(group, box, material.dark, -0.75, 1.24, 1.46, 0.78, 1.66, 0.04);
  piece(group, box, material.dark, 0.81, 1.87, 1.46, 0.9, 0.72, 0.05);
  piece(group, box, material.braces, 0.81, 1.87, 1.51, 0.07, 0.75, 0.08);
  piece(group, box, material.braces, 0.81, 1.86, 1.51, 0.94, 0.07, 0.08);
  piece(group, box, material.braces, 0, 0.49, 1.62, 4.05, 0.18, 0.62);
  for (const x of [-1.91, 1.91]) {
    piece(group, box, material.braces, x, 1.64, 1.46, 0.15, 2.48, 0.18);
  }
  buildCabinGuest(group, material, side);
}

function buildSentry(group, material, side) {
  const sentry = new THREE.Group();
  sentry.position.set(0, 6.47, 0.48);
  sentry.rotation.y = -side * 0.55;
  for (const x of [-0.13, 0.13]) {
    piece(sentry, box, material.uniform, x, 0.44, 0, 0.21, 0.78, 0.24);
    piece(sentry, box, material.dark, x, 0.10, 0.05, 0.23, 0.19, 0.34);
    piece(sentry, box, material.uniform, x * 2.1, 1.23, 0.15, 0.17, 0.31, 0.27).rotation.x = -0.65;
    piece(sentry, round, material.skin, x, 1.45, 0.32, 0.075, 0.08, 0.09);
    piece(sentry, box, material.dark, x * 0.58, 1.52, 0.35, 0.13, 0.11, 0.27);
  }
  piece(sentry, box, material.uniform, 0, 1.10, 0, 0.47, 0.61, 0.30);
  piece(sentry, box, material.dark, 0, 0.86, 0, 0.47, 0.09, 0.32);
  piece(sentry, round, material.skin, 0, 1.53, 0.04, 0.16, 0.20, 0.15);
  piece(sentry, round, material.helmet, 0, 1.69, 0.04, 0.21, 0.12, 0.20);
  group.add(sentry);
}

function buildTower(group, material, side) {
  piece(group, towerWall, material.stoneTrim, 0, 0.42, 0, 3.8, 0.84, 3.8);
  piece(group, towerWall, material.stone, 0, 3.28, 0, 3.2, 5.9, 3.2);
  piece(group, towerWall, material.stoneTrim, 0, 6.19, 0, 3.77, 0.56, 3.77);
  piece(group, box, material.dark, 0, 4.88, 1.43, 0.25, 0.86, 0.07);
  const lantern = new THREE.Group();
  lantern.visible = false;
  piece(lantern, box, new THREE.MeshBasicMaterial({ color: 0xffca78 }),
    0, 4.88, 1.47, 0.19, 0.72, 0.025).castShadow = false;
  const light = new THREE.PointLight(0xffb65c, 1.75, 20, 1.35);
  light.position.set(-side * 0.18, 4.85, 2.02);
  lantern.add(light);
  group.add(lantern);
  group.userData.nightLantern = lantern;
  piece(group, box, material.cloth, 0.54, 5.23, 1.56, 0.65, 1.38, 0.035);
  const snow = addSnowLayer(group);
  addSnowPatch(snow, 0, 6.48, 0.12, 1.48, 0.09, 1.36);
  for (let index = 0; index < 8; index++) {
    const angle = index * Math.PI / 4;
    const merlon = piece(group, box, material.stone, Math.sin(angle) * 1.47, 6.77,
      Math.cos(angle) * 1.47, 0.61, 0.66, 0.5);
    merlon.rotation.y = angle;
    addSnowPatch(snow, merlon.position.x, 7.11, merlon.position.z, 0.35, 0.10, 0.31);
  }
  buildSentry(group, material, side);
}

function buildTapir(group, material) {
  piece(group, round, material.tapir, -0.06, 0.87, 0, 0.92, 0.48, 0.39);
  piece(group, round, material.saddle, -0.22, 0.89, 0, 0.66, 0.46, 0.40);
  piece(group, round, material.tapir, 0.72, 0.84, 0, 0.47, 0.38, 0.31);
  piece(group, round, material.tapir, 1.02, 0.62, 0, 0.22, 0.25, 0.17);
  for (const z of [-0.23, 0.23]) {
    piece(group, round, material.ears, 0.68, 1.17, z, 0.10, 0.14, 0.07);
    piece(group, round, material.dark, 0.92, 0.91, z * 1.09, 0.045, 0.048, 0.034);
    for (const x of [-0.55, 0.48]) {
      piece(group, box, material.tapir, x, 0.32, z, 0.17, 0.64, 0.16);
    }
  }
}

export function createNightWolf(halfTrack) {
  const group = new THREE.Group();
  const coat = new THREE.MeshLambertMaterial({ color: 0x687381 });
  const back = new THREE.MeshLambertMaterial({ color: 0x3d4652 });
  const face = new THREE.MeshLambertMaterial({ color: 0x909ba3 });
  const eye = new THREE.MeshBasicMaterial({ color: 0xc4ad70 });
  piece(group, round, coat, 0, 0.78, 0.05, 0.27, 0.31, 0.72);
  piece(group, round, back, 0, 0.94, 0.02, 0.26, 0.17, 0.64);
  piece(group, round, coat, 0, 0.92, -0.48, 0.22, 0.34, 0.26).rotation.x = -0.42;
  piece(group, round, coat, 0, 1.1, -0.69, 0.19, 0.19, 0.25);
  piece(group, round, face, 0, 1.01, -0.9, 0.135, 0.105, 0.22);
  piece(group, round, back, 0, 1.03, -1.09, 0.09, 0.065, 0.06);
  const tail = piece(group, round, back, 0, 0.63, 0.91, 0.115, 0.12, 0.39);
  tail.rotation.x = 0.35;
  const legs = [];
  for (const side of [-1, 1]) {
    piece(group, round, back, side * 0.125, 1.30, -0.59, 0.077, 0.18, 0.085).rotation.z = -side * 0.21;
    piece(group, round, eye, side * 0.167, 1.13, -0.795, 0.023, 0.025, 0.041);
    for (const z of [-0.42, 0.48]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.15, 0.71, z);
      piece(leg, round, coat, 0, -0.18, 0, 0.086, 0.26, 0.115);
      piece(leg, round, back, 0, -0.48, 0.038, 0.065, 0.23, 0.07);
      piece(leg, round, face, 0, -0.64, -0.04, 0.083, 0.061, 0.13);
      group.add(leg);
      legs.push({ leg, phase: (side > 0 ? 0.45 : 0) + (z > 0 ? 1.18 : 0) });
    }
  }
  let enabled = false;
  let elapsed = 0;
  group.visible = false;
  return {
    group,
    reset() {
      elapsed = 0;
      group.visible = false;
    },
    setEnabled(value) {
      enabled = value;
      this.reset();
    },
    update(dt, distanceToRiver, reducedMotion) {
      if (!enabled) return;
      elapsed += dt;
      const cycle = elapsed % 13;
      group.visible = cycle >= 0.6 && cycle < 6.4;
      if (!group.visible) return;
      const progress = (cycle - 0.6) / 5.8;
      const side = Math.floor(elapsed / 13) % 2 ? -1 : 1;
      const z = 6 - 30 * progress;
      const stride = reducedMotion ? 0 : cycle * Math.PI * 7;
      const leap = Math.max(0, 1 - (distanceToRiver(z) / 3.7) ** 2);
      const bob = reducedMotion ? 0 : (1 - Math.cos(stride)) * 0.065;
      group.position.set(side * (halfTrack + 1.7 + 0.38 * Math.sin(progress * Math.PI)), -0.08 + bob + leap * 0.95, z);
      group.rotation.x = reducedMotion ? 0 : Math.sin(stride) * 0.073;
      tail.rotation.y = reducedMotion ? 0 : Math.sin(stride * 0.5) * 0.21;
      for (const { leg, phase } of legs) leg.rotation.x = reducedMotion ? 0 : Math.sin(stride + phase) * 0.64;
    }
  };
}

export function createKangaroo(halfTrack) {
  const group = new THREE.Group();
  const fur = new THREE.MeshLambertMaterial({ color: 0xa7683d });
  const belly = new THREE.MeshLambertMaterial({ color: 0xd9a570 });
  const paws = new THREE.MeshLambertMaterial({ color: 0x694534 });
  const { dark } = getMaterials();
  const torso = piece(group, round, fur, 0, 0.88, -0.07, 0.30, 0.54, 0.35);
  torso.rotation.x = 0.24;
  piece(group, round, belly, 0, 0.94, 0.17, 0.22, 0.42, 0.15);
  piece(group, round, fur, 0, 1.28, 0.19, 0.17, 0.31, 0.18).rotation.x = 0.38;
  piece(group, round, fur, 0, 1.53, 0.35, 0.16, 0.19, 0.22);
  piece(group, round, belly, 0, 1.47, 0.52, 0.116, 0.09, 0.16);
  piece(group, round, dark, 0, 1.49, 0.65, 0.067, 0.046, 0.038);
  const tail = piece(group, round, fur, 0, 0.45, -0.72, 0.09, 0.11, 0.57);
  tail.rotation.x = -0.35;
  const legs = [-1, 1].map(side => {
    const x = side * 0.19;
    piece(group, round, fur, side * 0.09, 1.78, 0.29, 0.06, 0.22, 0.075).rotation.z = -side * 0.18;
    piece(group, round, dark, side * 0.135, 1.56, 0.46, 0.032, 0.032, 0.038);
    piece(group, round, fur, x, 0.97, 0.36, 0.07, 0.22, 0.085).rotation.x = -0.43;
    const leg = new THREE.Group();
    leg.position.set(x, 0.56, -0.08);
    piece(leg, round, fur, 0, -0.08, 0.07, 0.16, 0.30, 0.24).rotation.x = -0.48;
    piece(leg, round, paws, 0, -0.42, 0.17, 0.093, 0.08, 0.27);
    group.add(leg);
    return leg;
  });
  let enabled = false;
  let scheduled = false;
  let direction = 1;
  let crossingOffset = 0;
  let contacted = false;
  let previousPosition = null;
  group.visible = false;

  function update(time, segmentZ, reducedMotion) {
    previousPosition = group.visible ? { x: group.position.x, y: group.position.y } : null;
    const progress = (segmentZ + 32 + crossingOffset) / 50;
    group.visible = enabled && scheduled && progress > 0 && progress < 1;
    if (!group.visible) return;
    const phase = (time * 2.4) % 1;
    const hop = reducedMotion ? 0 : 4 * phase * (1 - phase);
    const x = direction * (2 * progress - 1) * (halfTrack + 2);
    group.position.set(x, (Math.abs(x) < halfTrack ? 0 : -0.08) + hop * 0.48, 0.9);
    group.rotation.set(-0.09 * hop, direction * Math.PI / 2, 0);
    tail.rotation.x = -0.35 + hop * 0.22;
    for (const leg of legs) leg.rotation.x = -hop * 0.58;
  }

  return {
    group,
    setEnabled(value) {
      enabled = value;
      group.visible = false;
    },
    reset() {
      scheduled = enabled && Math.random() < 0.65;
      contacted = false;
      group.visible = false;
      if (scheduled) {
        direction = Math.random() < 0.5 ? -1 : 1;
        crossingOffset = Math.random() * 18 - 15;
      }
    },
    update,
    hit(playerBox, previousBox, segmentZ, distance) {
      if (contacted || !group.visible) return null;
      const { x, y, z: localZ } = group.position;
      const z = segmentZ + localZ;
      const previous = previousPosition ?? { x, y };
      const halfDepth = playerBox.halfZ + 0.32;
      const halfWidth = playerBox.halfW + 0.59;
      const entryX = previous.x - previousBox.x;
      const exitX = x - playerBox.x;
      const bounds = [
        [halfWidth - entryX, halfWidth - exitX],
        [halfWidth + entryX, halfWidth + exitX],
        [halfDepth - (z - distance), halfDepth - z],
        [halfDepth + (z - distance), halfDepth + z],
        [previousBox.maxY - previous.y, playerBox.maxY - y],
        [previous.y + 1.78 - previousBox.minY, y + 1.78 - playerBox.minY]
      ];
      let entry = 0;
      let exit = 1;
      for (const [start, end] of bounds) {
        if (start < 0 && end < 0) return null;
        if (start < 0) entry = Math.max(entry, -start / (end - start));
        if (end < 0) exit = Math.min(exit, start / (start - end));
      }
      if (entry > exit) return null;
      contacted = true;
      return { direction, stopZ: Math.max(0, z + halfDepth + 0.06) };
    },
    movePastPlayer(dt, time, segmentZ, reducedMotion) {
      crossingOffset += dt * 25;
      update(time, segmentZ, reducedMotion);
    }
  };
}

export function createWinterAnimals(side, offset, halfTrack) {
  const group = new THREE.Group();
  const { polarFur, polarMuzzle, penguinFeathers, penguinBill, dark } = getMaterials();
  const bear = new THREE.Group();
  bear.position.set(0.3 * side, 0, -0.65);
  bear.rotation.y = -side * 0.9;
  group.add(bear);
  piece(bear, round, polarFur, 0, 1.03, -0.12, 0.57, 0.62, 1.03);
  piece(bear, round, polarFur, 0, 1.38, 0.51, 0.43, 0.48, 0.52);
  piece(bear, round, polarFur, 0, 1.52, 0.91, 0.31, 0.30, 0.36);
  piece(bear, round, polarMuzzle, 0, 1.42, 1.18, 0.22, 0.15, 0.24);
  piece(bear, round, dark, 0, 1.46, 1.38, 0.095, 0.065, 0.055);
  for (const x of [-1, 1]) {
    piece(bear, round, polarFur, x * 0.22, 1.77, 0.78, 0.105, 0.13, 0.09);
    piece(bear, round, dark, x * 0.20, 1.56, 1.13, 0.041, 0.042, 0.033);
    for (const z of [-0.68, 0.46]) {
      piece(bear, round, polarFur, x * 0.34, 0.48, z, 0.21, 0.45, 0.24);
      piece(bear, round, polarMuzzle, x * 0.34, 0.11, z + 0.08, 0.23, 0.115, 0.29);
    }
  }

  const penguins = [1, 0.78, 0.88].map((size, index) => {
    const penguin = new THREE.Group();
    penguin.scale.setScalar(size);
    group.add(penguin);
    piece(penguin, round, penguinFeathers, 0, 0.4, 0, 0.245, 0.36, 0.22);
    piece(penguin, round, polarFur, 0, 0.38, 0.15, 0.18, 0.26, 0.09);
    piece(penguin, round, penguinFeathers, 0, 0.69, 0.025, 0.185, 0.17, 0.175);
    piece(penguin, round, penguinBill, 0, 0.66, 0.19, 0.058, 0.043, 0.095);
    const feet = [];
    for (const x of [-1, 1]) {
      piece(penguin, round, polarFur, x * 0.079, 0.723, 0.158, 0.049, 0.062, 0.033);
      piece(penguin, round, dark, x * 0.079, 0.726, 0.185, 0.022, 0.026, 0.015);
      feet.push(piece(penguin, round, penguinBill, x * 0.09, 0.055, 0.095, 0.088, 0.048, 0.145));
      piece(penguin, round, penguinFeathers, x * 0.225, 0.39, -0.018, 0.065, 0.19, 0.093).rotation.z = x * 0.32;
    }
    return { penguin, feet, size, impact: null };
  });
  const crossingEdge = halfTrack + 1.25;
  group.userData.hitPenguins = (playerBox, previousBox, segmentZ, distance, time, reducedMotion) => {
    for (const walker of penguins) {
      if (walker.impact) continue;
      const { penguin, size } = walker;
      const x = group.position.x + penguin.position.x;
      const y = group.position.y + penguin.position.y;
      const z = segmentZ + group.position.z + penguin.position.z;
      const closestZ = Math.max(z - distance, Math.min(0, z));
      const contact = distance > 0 ? 1 - (z - closestZ) / distance : 1;
      const playerAtContact = {
        ...playerBox,
        x: previousBox.x + (playerBox.x - previousBox.x) * contact,
        minY: previousBox.minY + (playerBox.minY - previousBox.minY) * contact,
        maxY: previousBox.maxY + (playerBox.maxY - previousBox.maxY) * contact
      };
      if (!checkPlayerObstacleCollision(playerAtContact, {
        x, z: closestZ, minY: y, maxY: y + 0.86 * size, hx: 0.25 * size, hz: 0.25 * size
      })) continue;

      const direction = Math.sign(x - playerAtContact.x) || Math.sign(penguin.rotation.y);
      walker.impact = { time, x: penguin.position.x, y: penguin.position.y,
        z: penguin.position.z + closestZ - z, yaw: penguin.rotation.y, direction,
        travel: Math.max(1.65, crossingEdge - x * direction), reducedMotion };
      moveEjectedPenguin(walker, time);
    }
  };
  group.userData.resetPenguins = () => {
    for (const walker of penguins) walker.impact = null;
    group.userData.updateScenery(0);
  };

  function moveEjectedPenguin({ penguin, impact }, time) {
    const progress = impact.reducedMotion ? 1 : Math.min(1, (time - impact.time) / 0.54);
    const travel = 1 - (1 - progress) ** 2;
    penguin.position.set(impact.x + impact.direction * impact.travel * travel,
      impact.y * (1 - progress) + 4.6 * progress * (1 - progress),
      impact.z - travel * 1.5);
    penguin.rotation.set(0, impact.yaw + impact.direction * Math.PI * travel,
      -impact.direction * Math.PI * 2 * progress);
  }

  group.userData.updateScenery = time => {
    penguins.forEach((walker, index) => {
      if (walker.impact) {
        moveEjectedPenguin(walker, time);
        return;
      }
      const { penguin, feet } = walker;
      const cycle = (time + index * 0.47 + (side > 0 ? 0 : 3)) % 10;
      const direction = cycle < 5 ? 1 : -1;
      const elapsed = cycle % 5;
      const progress = Math.min(1, Math.max(0, (elapsed - 0.35) / 4.3));
      const walking = progress > 0 && progress < 1;
      const x = direction * (2 * progress - 1) * crossingEdge;
      const step = walking ? Math.sin(elapsed * Math.PI * 5) : 0;
      penguin.position.set(x - side * offset,
        Math.max(0, Math.min(0.1, (halfTrack + 0.18 - Math.abs(x)) * 0.55)) + Math.abs(step) * 0.028,
        0.7 + index * 0.72);
      penguin.rotation.y = direction * Math.PI / 2;
      penguin.rotation.x = step * 0.13;
      penguin.rotation.z = 0;
      feet.forEach((foot, footIndex) => {
        const stride = step * (footIndex === 0 ? 1 : -1);
        foot.position.y = 0.055 + Math.max(0, stride) * 0.055;
        foot.position.z = 0.095 + stride * 0.07;
      });
    });
  };
  group.userData.updateScenery(0);
  return group;
}

export function createRunnerScenery(kind, side) {
  const group = new THREE.Group();
  const material = getMaterials();
  if (kind === 'cabin') {
    buildCabin(group, material, side);
    group.rotation.y = -side * 0.42;
  } else if (kind === 'tower') {
    buildTower(group, material, side);
    group.rotation.y = -side * 0.23;
  } else {
    buildTapir(group, material);
    const young = new THREE.Group();
    buildTapir(young, material);
    young.position.set(-side * 0.34, 0, -1.45);
    young.rotation.y = -0.36;
    young.scale.setScalar(0.64);
    group.add(young);
    group.rotation.y = side === 1 ? 0.38 : Math.PI - 0.38;
  }
  return group;
}
