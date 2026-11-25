import * as THREE from '../../../core/three.js';
import { getRunnerTexture } from '../theme/materials.js';

const box = new THREE.BoxGeometry(1, 1, 1);
const towerWall = new THREE.CylinderGeometry(0.43, 0.5, 1, 8);
const round = new THREE.IcosahedronGeometry(1, 1);
const bowlGeometry = new THREE.CylinderGeometry(0.16, 0.095, 0.075, 10);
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
    tapir: material(0x444139),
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
  piece(group, box, material.cloth, 0.54, 5.23, 1.56, 0.65, 1.38, 0.035);
  for (let index = 0; index < 8; index++) {
    const angle = index * Math.PI / 4;
    const merlon = piece(group, box, material.stone, Math.sin(angle) * 1.47, 6.77,
      Math.cos(angle) * 1.47, 0.61, 0.66, 0.5);
    merlon.rotation.y = angle;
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
