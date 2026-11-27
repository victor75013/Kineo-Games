import * as THREE from '../../../core/three.js';

const round = new THREE.IcosahedronGeometry(1, 1);
const branch = new THREE.CylinderGeometry(0.065, 0.11, 1, 7);
const beak = new THREE.ConeGeometry(1, 1, 4);
const wood = new THREE.MeshLambertMaterial({ color: 0x423429 });
const feathers = new THREE.MeshLambertMaterial({ color: 0x81694f });
const wings = new THREE.MeshLambertMaterial({ color: 0x544337 });
const face = new THREE.MeshLambertMaterial({ color: 0xd3be98 });
const eyes = new THREE.MeshLambertMaterial({ color: 0xe9ac49, emissive: 0x51310c });
const pupils = new THREE.MeshLambertMaterial({ color: 0x17140f });

export function createNightOwl(side, trackHalfWidth) {
  const group = new THREE.Group();
  group.position.set(side * (trackHalfWidth + 1.1), -0.1, -1.4);
  group.rotation.y = -side * Math.PI / 4;
  group.visible = false;

  function part(parent, geometry, material, x, y, z, sx, sy, sz) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    return mesh;
  }

  part(group, branch, wood, side * 0.38, 0.72, 0, 1, 1.44, 1);
  part(group, branch, wood, 0, 1.4, 0, 1, 1.05, 1).rotation.z = Math.PI / 2;
  part(group, round, feathers, 0, 1.72, 0, 0.27, 0.33, 0.21);
  part(group, round, face, 0, 1.69, 0.15, 0.18, 0.24, 0.10);
  const head = new THREE.Group();
  head.position.y = 2.01;
  group.add(head);
  part(head, round, feathers, 0, 0, 0, 0.29, 0.22, 0.22);
  part(head, beak, eyes, 0, -0.09, 0.235, 0.05, 0.10, 0.05).rotation.z = Math.PI;
  for (const sign of [-1, 1]) {
    part(group, round, wings, sign * 0.22, 1.69, -0.04, 0.105, 0.26, 0.15);
    part(head, round, face, sign * 0.12, 0.01, 0.166, 0.14, 0.13, 0.08);
    part(head, round, eyes, sign * 0.12, 0.027, 0.23, 0.06, 0.061, 0.03);
    part(head, round, pupils, sign * 0.12, 0.027, 0.257, 0.029, 0.037, 0.013);
  }
  group.userData.updateScenery = time => {
    head.rotation.y = 0.42 * Math.sin(time * 1.35 + side);
    head.rotation.z = 0.07 * Math.sin(time * 0.9 + side);
  };
  return group;
}
