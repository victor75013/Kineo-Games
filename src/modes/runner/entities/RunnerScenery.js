import * as THREE from '../../../core/three.js';
import { getRunnerTexture } from '../theme/materials.js';

const box = new THREE.BoxGeometry(1, 1, 1);
const towerWall = new THREE.CylinderGeometry(0.43, 0.5, 1, 8);
const round = new THREE.IcosahedronGeometry(1, 1);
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
    ears: material(0x6c5f50)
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

function buildCabin(group, material) {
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
}

function buildTower(group, material) {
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
    buildCabin(group, material);
    group.rotation.y = -side * 0.42;
  } else if (kind === 'tower') {
    buildTower(group, material);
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
