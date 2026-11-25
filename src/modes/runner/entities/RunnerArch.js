import * as THREE from '../../../core/three.js';
import { getRunnerTexture } from '../theme/materials.js';

const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const mossGeometry = new THREE.IcosahedronGeometry(1, 0);

const flagShape = new THREE.Shape();
flagShape.moveTo(-0.38, 0);
flagShape.lineTo(0.38, 0);
flagShape.lineTo(0.38, -1.45);
flagShape.lineTo(0, -1.15);
flagShape.lineTo(-0.38, -1.45);
flagShape.closePath();
const flagGeometry = new THREE.ShapeGeometry(flagShape);

const materials = new Map();
function material(color, surface) {
  const key = `${color}:${surface}`;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshLambertMaterial({
      color,
      map: surface ? getRunnerTexture(surface) : null
    }));
  }
  return materials.get(key);
}

function addPart(group, geometry, color, x, y, z, width, height, depth, angle = 0, surface) {
  const solid = geometry === boxGeometry || geometry === mossGeometry;
  const mesh = new THREE.Mesh(geometry, material(color, surface ?? (geometry === boxGeometry ? 'stone' : null)));
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  mesh.rotation.z = angle;
  mesh.castShadow = solid;
  mesh.receiveShadow = solid;
  group.add(mesh);
}

function addStoneArch(group, halfTrack, ochre) {
  const radius = halfTrack + 0.95;
  const stone = ochre ? [0xc18a52, 0xaa7346, 0xcc985e] : [0x758373, 0x65786c, 0x87937d];
  const moss = ochre ? 0x879844 : 0x768b39;
  const depth = 1.35;

  for (const side of [-1, 1]) {
    const x = side * radius;
    addPart(group, boxGeometry, stone[1], x, 0.28, 0, 1.85, 0.56, 1.85);
    for (let course = 0; course < 5; course++) {
      addPart(group, boxGeometry, stone[course % 3], x, 0.89 + course * 0.7, 0,
        course % 2 ? 1.43 : 1.58, 0.69, depth);
    }

    addPart(group, boxGeometry, stone[2], x, 4.41, 0, 1.74, 0.35, 1.54);
    addPart(group, boxGeometry, stone[0], x + side * 0.44, 4.81, 0, 0.68, 0.47, 1.37);
    addPart(group, flagGeometry, ochre ? 0xb44f32 : 0x983e2c, x, 4.18, depth / 2 + 0.08, 1, 1, 1);

    for (let leaf = 0; leaf < 5; leaf++) {
      addPart(group, mossGeometry, moss, x + side * (0.38 - leaf * 0.12),
        4.54 - leaf * (ochre ? 0.08 : 0.24), 0.79, 0.38, 0.14, 0.22);
    }
  }

  for (let index = 0; index < 15; index++) {
    const angle = Math.PI * index / 14;
    const keystone = ochre && index === 7;
    const x = radius * Math.cos(angle);
    const y = 4.06 + Math.sin(angle) * (ochre ? 2.55 : 3.2);
    const rotation = Math.atan2(radius * Math.sin(angle), (ochre ? 2.55 : 3.2) * Math.cos(angle));
    addPart(group, boxGeometry, stone[index % 3], x, y, 0, keystone ? 1.52 : 1.11, 1.08,
      keystone ? 1.8 : depth, rotation);
    if (index % 3 === 0) {
      addPart(group, mossGeometry, moss, x, y + 0.53, 0.32, 0.62, 0.18, 0.46);
    }
  }
}

function addTimberGate(group, halfTrack) {
  const postX = halfTrack + 0.93;
  const timber = 0x9b643b;
  const brace = 0x704529;
  const rope = 0xd9b985;
  addPart(group, boxGeometry, timber, 0, 6.05, 0, postX * 2 + 2, 0.8, 1.05, 0, 'wood');

  for (const side of [-1, 1]) {
    const x = side * postX;
    addPart(group, boxGeometry, 0x958263, x, 0.33, 0, 1.66, 0.66, 1.58);
    addPart(group, boxGeometry, timber, x, 3.44, 0, 0.85, 6, 0.92, side * 0.08, 'wood');
    addPart(group, boxGeometry, brace, x - side * 0.77, 5.22, 0, 0.35, 1.94, 0.62, -side * 0.8, 'wood');
    for (let strand = 0; strand < 3; strand++) {
      addPart(group, boxGeometry, rope, x - side * 0.18, 5.91 + strand * 0.14, 0, 1.03, 0.08, 1.13);
    }
  }

  for (const x of [-1.2, 0, 1.2]) {
    addPart(group, flagGeometry, x ? 0xd08632 : 0xe2aa43, x, 5.76, 0.48, 0.75, 0.52, 1);
  }
}

function addTrilithon(group, halfTrack) {
  const postX = halfTrack + 1.13;
  const sandstone = 0xc3a274;
  addPart(group, boxGeometry, 0xd4b78c, 0, 5.89, 0, postX * 2 + 1.9, 1.22, 1.78);

  for (const side of [-1, 1]) {
    const x = side * postX;
    addPart(group, boxGeometry, sandstone, x, 2.73, 0, 1.56, 5.54, 1.55, -side * 0.05);
    addPart(group, mossGeometry, 0x7c8a42, x + side * 0.54, 0.19, 0.38, 0.79, 0.31, 0.71);
    addPart(group, mossGeometry, 0x8e9a49, x, 6.43, 0.37, 0.85, 0.2, 0.53);
  }

  for (const radius of [0.33, 0.47]) {
    const carving = new THREE.RingGeometry(radius - 0.018, radius, 32);
    addPart(group, carving, 0xa78155, 0, 5.89, 0.895, 1, 1, 1);
  }
}

export function createRunnerArch(index, trackWidth) {
  const group = new THREE.Group();
  const halfTrack = trackWidth / 2;

  switch (index) {
    case 0: addStoneArch(group, halfTrack, false); break;
    case 1: addTimberGate(group, halfTrack); break;
    case 2: addTrilithon(group, halfTrack); break;
    case 3: addStoneArch(group, halfTrack, true); break;
  }

  return group;
}
