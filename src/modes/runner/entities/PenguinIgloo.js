import * as THREE from '../../../core/three.js';
import { facets } from './SceneryGeometry.js';

const snow = [0xe8f4fa, 0xd3e7f2, 0xf3f9ff, 0xe0edf7];
const radius = 1.48;
const mouth = 1.75;
const wall = new THREE.BoxGeometry(1, 1, 1);
const material = new THREE.MeshLambertMaterial({ vertexColors: true });

const geometry = facets(add => {
  const rows = [8, 12, 16, 20, 20, 20];
  rows.forEach((blocks, row) => {
    const theta = row * Math.PI / (2 * rows.length);
    const height = Math.PI / (2 * rows.length);
    const step = Math.PI * 2 / blocks;
    for (let brick = 0; brick < blocks; brick++) {
      const phi = (brick + (row % 2 ? 0.5 : 0)) * step;
      const angle = phi + step / 2;
      // The entrance tunnel covers the gap left in the lower courses.
      if (row >= 3 && Math.sin(angle) > 0.78) continue;
      const wedge = new THREE.SphereGeometry(radius, 3, 2, phi + 0.012, step - 0.024,
        theta + 0.011, height - 0.022);
      add(wedge, snow[(row * 3 + brick) % snow.length], 0, 0, 0, 1, 1.12, 1);
      wedge.dispose();
    }
  });
  const cap = new THREE.SphereGeometry(radius, 12, 3, 0, Math.PI * 2, 0, 0.047);
  add(cap, snow[2], 0, 0, 0, 1, 1.12, 1);
  cap.dispose();

  for (const side of [-1, 1]) {
    add(wall, snow[1], side * 0.69, 0.22, mouth - 0.49, 0.24, 0.46, 1.02);
  }
  for (let stone = 0; stone < 9; stone++) {
    const angle = (stone + 0.5) * Math.PI / 9;
    add(wall, snow[stone % snow.length], 0.69 * Math.cos(angle), 0.43 + 0.69 * Math.sin(angle),
      mouth - 0.49, 0.25, 0.23, 1.02, 0, 0, angle - Math.PI / 2);
  }
  add(wall, 0x536d82, 0, 0.52, mouth - 1.04, 1.32, 1.04, 0.08);
});

export function createPenguinIgloo() {
  const igloo = new THREE.Mesh(geometry, material);
  igloo.name = 'Penguin igloo';
  igloo.castShadow = igloo.receiveShadow = true;
  return igloo;
}
