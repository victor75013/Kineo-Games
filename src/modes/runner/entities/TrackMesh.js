/* Procedural scenery recycled with each section of the runner track. */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';

export function createTrackSegments() {
  const { trackWidth, trackHeight, segmentLength, segmentCount } = RUNNER_CONFIG;
  const { mortar, paving, grass, bark, leaves, arch } = RUNNER_THEME.track;
  const material = color => new THREE.MeshLambertMaterial({ color });
  const mortarMaterial = material(mortar);
  const grassMaterial = material(grass);
  const barkMaterial = material(bark);
  const instanceMaterial = material(0xffffff);
  const stoneMaterial = material(arch);

  const floorGeometry = new THREE.BoxGeometry(trackWidth, trackHeight, segmentLength);
  const grassGeometry = new THREE.PlaneGeometry(72, segmentLength);
  const tileGeometry = new THREE.BoxGeometry(trackWidth / 3 - 0.06, 0.07, segmentLength / 5 - 0.06);
  const trunkGeometry = new THREE.CylinderGeometry(0.2, 0.38, 1, 5);
  const crownGeometry = new THREE.IcosahedronGeometry(1, 0);
  const pierGeometry = new THREE.BoxGeometry(1.1, 4.4, 1.3);
  const archStoneGeometry = new THREE.BoxGeometry(1.1, 1.1, 1.3);
  const transform = new THREE.Object3D();
  const color = new THREE.Color();

  function addInstance(mesh, index, x, y, z, scaleX, scaleY, scaleZ, tint, angle = 0) {
    transform.position.set(x, y, z);
    transform.rotation.set(0, 0, angle);
    transform.scale.set(scaleX, scaleY, scaleZ);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
    mesh.setColorAt(index, color.setHex(tint));
  }

  return Array.from({ length: segmentCount }, (_, index) => {
    const group = new THREE.Group();
    group.position.z = segmentLength - index * segmentLength;

    const floor = new THREE.Mesh(floorGeometry, mortarMaterial);
    floor.position.y = -trackHeight / 2;
    const terrain = new THREE.Mesh(grassGeometry, grassMaterial);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.1;

    const tiles = new THREE.InstancedMesh(tileGeometry, instanceMaterial, 15);
    for (let row = 0; row < 5; row++) {
      for (let lane = 0; lane < 3; lane++) {
        const tint = paving[(index * 3 + row * 3 + lane * 2 + Math.floor(row / 2)) % paving.length];
        addInstance(tiles, row * 3 + lane, (lane - 1) * trackWidth / 3, -0.024,
          ((row + 0.5) / 5 - 0.5) * segmentLength, 1, 1, 1, tint);
      }
    }

    const trunks = new THREE.InstancedMesh(trunkGeometry, barkMaterial, 4);
    const crowns = new THREE.InstancedMesh(crownGeometry, instanceMaterial, 8);
    for (let tree = 0; tree < 4; tree++) {
      const side = tree % 2 ? 1 : -1;
      const depth = Math.floor(tree / 2);
      const x = side * (7.5 + depth * 7 + ((index + tree * 3) % 5) * 0.6);
      const z = ((index * 3 + tree * 7) % 9) - 4;
      const height = 4.5 + ((index * 7 + tree * 3) % 7) * 0.55;
      addInstance(trunks, tree, x, height / 2 - 0.1, z, 1, height, 1, 0xffffff);
      addInstance(crowns, tree * 2, x, height, z, 2.9, 2.4, 2.7, leaves[(index + tree) % 4]);
      addInstance(crowns, tree * 2 + 1, x + side * 1.15, height + 1.1, z + 0.45,
        2.2, 2, 2.2, leaves[(index + tree + 2) % 4]);
    }
    group.add(terrain, floor, tiles, trunks, crowns);

    if (index % 5 === 2) {
      const radius = trackWidth / 2 + 0.65;
      for (const side of [-1, 1]) {
        const pier = new THREE.Mesh(pierGeometry, stoneMaterial);
        pier.position.set(side * radius, 2.1, 0);
        group.add(pier);
      }
      const stones = new THREE.InstancedMesh(archStoneGeometry, instanceMaterial, 13);
      for (let stone = 0; stone < 13; stone++) {
        const angle = Math.PI * stone / 12;
        addInstance(stones, stone, Math.cos(angle) * radius, 4.25 + Math.sin(angle) * 2.65, 0,
          1, 1.15, 1, stone % 2 ? arch : 0x899582, angle);
      }
      group.add(stones);
    }

    return group;
  });
}
