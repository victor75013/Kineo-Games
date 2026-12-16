/* --------------------------------------------------
   Fichier : src/modes/runner/entities/IglooPortal.js
   Rôle    : Entrée du tunnel sous-marin en igloo, pour la météo neige
   Qui le modifie : Direction Artistique 3D / Modeleur Runner

   Il habille la porte du tunnel sans changer son ouverture : le joueur
   y entre exactement comme dans la porte métallique. Il reste dans la
   largeur de la porte d'origine pour ne pas toucher le pont voisin.
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { facets } from './SceneryGeometry.js';

// Same snow and ice as the snow obstacles.
const drift = [0xf2f8ff, 0xe2eef6, 0xcfe0ec, 0xb3cbdc];
const frost = [0xe2f6f7, 0xc2e8ec, 0xa2d8de, 0x86c4cd];
const box = new THREE.BoxGeometry(1, 1, 1);
const lump = new THREE.DodecahedronGeometry(0.5, 0);
const cone = new THREE.ConeGeometry(0.5, 1, 7);
const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const glow = new THREE.MeshBasicMaterial({ vertexColors: true });

const halfOpening = RUNNER_CONFIG.tunnelEntranceWidth / 2 + 0.018;
const shoulder = 1.84;
const wallX = halfOpening + 0.16;
const front = 0.72;
const back = -0.3;

let shell;
let lights;

function buildShell() {
  return facets(add => {
    // Porch walls: staggered ice bricks on both sides of the opening.
    const length = front - back;
    for (const side of [-1, 1]) {
      for (let course = 0; course < 6; course++) {
        const bricks = course % 2 ? 3 : 2;
        for (let i = 0; i < bricks; i++) {
          const size = length / bricks;
          add(box, frost[(course + i) % 4], side * wallX, 0.155 + course * 0.307,
            back + size * (i + 0.5), 0.26, 0.29, size * 0.95);
        }
      }
    }
    // Porch vault: rings of ice bricks, the inside clear of the opening.
    const rx = wallX;
    const ry = 0.9;
    for (let ring = 0; ring < 3; ring++) {
      const z = back + (ring + 0.5) * (front - back) / 3;
      const blocks = 9;
      for (let i = 0; i < blocks; i++) {
        const theta = (i + 0.5 + (ring % 2) * 0.25) * Math.PI / (blocks + (ring % 2) * 0.5);
        const tangent = Math.atan2(ry * Math.cos(theta), -rx * Math.sin(theta));
        add(box, frost[(i + ring * 2) % 4], rx * Math.cos(theta), shoulder + ry * Math.sin(theta), z,
          0.42, 0.3, (front - back) / 3 * 0.95, 0, 0, tangent);
      }
    }
    // Elongated dome over the passage, built like the penguins' igloo.
    const center = [0, 0, -1.85];
    const radii = [wallX + 0.08, 3.25, 2.05];
    const rows = [10, 14, 16, 18, 18, 18];
    // The last band is left to the cap.
    rows.slice(0, -1).forEach((blocks, row) => {
      const height = Math.PI / (2 * rows.length);
      const theta = Math.PI / 2 - (row + 1) * height;
      const step = Math.PI * 2 / blocks;
      for (let brick = 0; brick < blocks; brick++) {
        const phi = (brick + (row % 2 ? 0.5 : 0)) * step;
        const mid = theta + height / 2;
        const direction = [-Math.cos(phi + step / 2) * Math.sin(mid), Math.cos(mid), Math.sin(phi + step / 2) * Math.sin(mid)];
        const point = direction.map((value, axis) => center[axis] + value * radii[axis]);
        // The porch takes the place of the front bricks.
        if (point[2] > center[2] && point[1] < shoulder + ry + 0.12 && Math.abs(point[0]) < wallX + 0.1) continue;
        const wedge = new THREE.SphereGeometry(1, 3, 2, phi + 0.01, step - 0.02, theta + 0.008, height - 0.016);
        add(wedge, drift[(row * 3 + brick) % 4], ...center, ...radii);
        wedge.dispose();
      }
    });
    const cap = new THREE.SphereGeometry(1, 12, 2, 0, Math.PI * 2, 0, Math.PI / (2 * rows.length) - 0.01);
    add(cap, drift[0], ...center, ...radii);
    cap.dispose();
    // Snow piled on the porch and drifts at its feet.
    add(lump, drift[0], 0, shoulder + ry + 0.2, 0.2, wallX * 1.6, 0.34, 1.05, 0, 0.2);
    for (const side of [-1, 1]) {
      add(lump, drift[1], side * (wallX - 0.04), shoulder + 0.55, 0.25, 0.36, 0.46, 1.0, 0, 0, -side * 0.6);
      add(lump, drift[2], side * (wallX - 0.02), 0.12, front + 0.05, 0.34, 0.3, 0.5, 0, side * 0.4);
      add(lump, drift[3], side * (wallX - 0.04), 0.05, front + 0.32, 0.28, 0.12, 0.28);
    }
    // Ice slab carrying the tunnel sign.
    add(box, frost[3], 0, 3.14, front + 0.02, 2.2, 0.56, 0.08);
    add(box, frost[1], 0, 3.14, front - 0.02, 2.32, 0.66, 0.06);
    // Icicles under the porch's front edge, high above the runner.
    [-0.75, -0.42, -0.1, 0.2, 0.5, 0.8].forEach((x, i) => {
      const inside = shoulder + (ry - 0.15) * Math.sin(Math.acos(Math.max(-1, Math.min(1, x / (rx - 0.15)))));
      const length = [0.2, 0.13, 0.24, 0.16, 0.22, 0.12][i];
      add(cone, frost[i % 2], x, inside - length / 2, front - 0.04, 0.07, length, 0.07, Math.PI, 0, 0);
    });
  });
}

// Two ice lanterns stand in for the gate's lamps.
function buildLights() {
  return facets(add => {
    for (const side of [-1, 1]) {
      add(box, 0xbff4ff, side * (wallX + 0.02), 1.22, front + 0.02, 0.12, 0.34, 0.08);
    }
  });
}

export function createIglooPortal() {
  shell ??= buildShell();
  lights ??= buildLights();
  const igloo = new THREE.Group();
  igloo.name = 'Igloo tunnel entrance';
  const body = new THREE.Mesh(shell, material);
  body.castShadow = body.receiveShadow = true;
  igloo.add(body, new THREE.Mesh(lights, glow));
  return igloo;
}

// Where the tunnel sign hangs on the igloo.
export const IGLOO_SIGN_POSITION = [0, 3.14, front + 0.065];
