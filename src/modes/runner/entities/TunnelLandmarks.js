import * as THREE from '../../../core/three.js';
import { facets } from './SceneryGeometry.js';
import { createTunnelWreck } from './TunnelWreck.js';

const bedY = -2.995;
const sides = [-1, 1];
const wreckSites = new Map([
  [3, { side: 1, distance: 11.6, z: -0.5, yaw: -0.59, roll: -0.20, collapsed: false }],
  [6, { side: -1, distance: 16.4, z: 0.9, yaw: 0.48, roll: 0.32, collapsed: true }],
  [5, { side: 1, distance: 18, z: -1.0, yaw: 0.83, roll: 0.27, collapsed: true }]
]);

const masonry = new THREE.BoxGeometry(1, 1, 1);
const pebble = new THREE.DodecahedronGeometry(1, 0);

export function addLandmarks(chunk, section, radius, material, random) {
  const site = wreckSites.get(section);
  if (site) {
    const { side, distance, z, yaw, roll, collapsed } = site;
    const wreck = createTunnelWreck(collapsed, material);
    wreck.position.set(side * (radius + distance), bedY - 0.27, z);
    wreck.rotation.set(0.055, yaw, roll, 'YXZ');
    chunk.add(wreck);
  }

  if (section % 3 === 0) return;
  const side = section % 3 === 1 && section !== 4 ? 1 : -1;
  const ruins = facets(add => {
    const x = side * (radius + (section === 2 ? 17 : 10) + random() * 3.8);
    const z = -3.1 + random() * 4.6;
    const y = bedY - 0.26;
    const rotation = -side * (0.77 + random() * 0.30);
    const fallen = Math.floor(section / 3) === 2;
    const scatter = [0x9b9b80, 0x7d8d85, 0x9d9a83, 0x7e8d77];
    function block(offset, lift, width, height, thickness, roll, index) {
      add(masonry, scatter[index % scatter.length],
        x + Math.cos(rotation) * offset, y + lift, z - Math.sin(rotation) * offset,
        width, height, thickness, 0.055, rotation, roll);
    }
    for (const post of sides) {
      block(post * 2.03, 0.39, 1.53, 1.06, 1.37, post * 0.05, 0);
      const courses = fallen && post < 0 ? 1 : 3;
      for (let row = 1; row <= courses; row++) {
        block(post * (2.03 - row * 0.035), 0.56 + row * 0.72,
          1.04 + random() * 0.14, 0.70, 1.09, (random() - 0.5) * 0.13, row);
      }
    }
    if (fallen) {
      for (let blockIndex = 0; blockIndex < 3; blockIndex++) {
        const offset = (blockIndex - 1) * 1.12;
        block(offset, 0.54, 0.94, 0.70, 1.06, -0.5 + random() * 0.76, blockIndex);
      }
    } else {
      for (let voussoir = 0; voussoir < 7; voussoir++) {
        const angle = (voussoir + 0.5) * Math.PI / 7;
        block(Math.cos(angle) * 1.98, 3.11 + Math.sin(angle) * 1.75,
          0.87, 0.98, 0.98, angle - Math.PI / 2, voussoir);
      }
    }
    for (let fragment = 0; fragment < 5; fragment++) {
      const px = x + (random() - 0.5) * 8;
      const pz = z + 1 + random() * 3.3;
      add(pebble, scatter[fragment % scatter.length], px, bedY, pz,
        0.6 + random() * 0.42, 0.44, 0.93, random(), random() * Math.PI, 0.1);
    }
  });
  const arch = new THREE.Mesh(ruins, material);
  arch.name = 'SunkenRuins';
  chunk.add(arch);
}
