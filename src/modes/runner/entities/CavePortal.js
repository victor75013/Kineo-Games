/* --------------------------------------------------
   Fichier : src/modes/runner/entities/CavePortal.js
   Rôle    : Entrées du tunnel en grotte : moussue au bord de la rivière,
             arche de nacre et coquillage géant pour le tunnel retour
   Qui le modifie : Direction Artistique 3D / Modeleur Runner

   Comme l'igloo, la grotte habille la porte sans changer son ouverture :
   on y entre exactement comme dans la porte métallique, et elle reste
   dans la largeur de la porte d'origine.
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { facets } from './SceneryGeometry.js';

const box = new THREE.BoxGeometry(1, 1, 1);
const rock = new THREE.DodecahedronGeometry(0.5, 0);
const pebble = new THREE.IcosahedronGeometry(0.5, 0);
const cone = new THREE.ConeGeometry(0.5, 1, 6);
const shaded = new THREE.MeshLambertMaterial({ vertexColors: true });
const glowing = new THREE.MeshBasicMaterial({ vertexColors: true });

const halfOpening = RUNNER_CONFIG.tunnelEntranceWidth / 2 + 0.018;
const shoulder = 1.84;
const wallX = halfOpening + 0.17;
const front = 0.72;
const back = -0.3;
const archRise = 0.9;

// The valley's riverside rock, moss and leaves.
const land = {
  rock: [0x9a8f84, 0x857a70, 0xaea397, 0x766c63],
  moss: [0x2f5a35, 0x3f7040, 0x557f3f, 0x6b8f45],
  leaves: RUNNER_THEME.track.leaves,
  vine: 0x2c4a30
};
// The tunnel's riverbed stone, reeds and starfish.
const sea = {
  rock: [...RUNNER_THEME.tunnel.stones, 0x4b6463],
  moss: RUNNER_THEME.tunnel.reeds,
  coral: [0xe58a7a, 0xf0a65f, 0xc7739e, 0xf2c4a0],
  starfish: RUNNER_THEME.tunnel.starfish
};

// Small deterministic jitter so the rocks look natural but never move.
const jitter = (i, amount) => (Math.sin(i * 12.9898) * 43758.5453 % 1) * amount;

// Boulders framing the opening: two piers and an arch.
function archRocks(add, palette) {
  for (const side of [-1, 1]) {
    for (let course = 0; course < 6; course++) {
      for (const [z, d] of [[back + 0.25, 0.55], [front - 0.25, 0.55]]) {
        const i = course * 4 + (z > 0 ? 1 : 0) + (side > 0 ? 2 : 0);
        add(rock, palette.rock[i % palette.rock.length], side * (wallX + jitter(i, 0.02)), 0.17 + course * 0.31,
          z + jitter(i + 7, 0.05), 0.26, 0.38, d, jitter(i, 0.3), jitter(i + 5, 0.15), jitter(i + 3, 0.2));
      }
    }
  }
  const rx = wallX;
  for (const [z, d] of [[back + 0.25, 0.55], [front - 0.25, 0.55]]) {
    for (let i = 0; i < 9; i++) {
      const theta = (i + 0.5) * Math.PI / 9;
      const k = i + (z > 0 ? 20 : 40);
      add(rock, palette.rock[k % palette.rock.length], rx * Math.cos(theta), shoulder + archRise * Math.sin(theta), z,
        0.5, 0.34, d, jitter(k, 0.3), jitter(k + 4, 0.15), Math.PI / 2 + theta + jitter(k + 1, 0.15));
    }
  }
}

// Lianas hanging from the arch: long at the sides, short above the runner.
function lianas(add, color, tips) {
  const strands = [[-1.2, 0.95], [-1.12, 1.4], [-0.42, 2.25], [-0.1, 2.3], [0.25, 2.22], [0.62, 2.12], [1.12, 1.3], [1.2, 1.05]];
  strands.forEach(([x, bottom], i) => {
    const topY = shoulder + (archRise - 0.12) * Math.sin(Math.acos(Math.max(-1, Math.min(1, x / wallX))));
    const z = front + 0.02;
    add(box, color, x, (topY + bottom) / 2, z, 0.035, topY - bottom, 0.035, 0, 0, jitter(i, 0.06));
    for (let leaf = bottom + 0.1; leaf < topY - 0.05; leaf += 0.22) {
      // Leaves on the side strands turn away from the passage.
      const offset = Math.abs(x) > 1 ? Math.sign(x) * 0.05 : (leaf * 7 % 2 ? 0.05 : -0.05);
      add(cone, tips[(i + Math.round(leaf * 7)) % tips.length], x + offset, leaf, z + 0.03,
        0.1, 0.14, 0.035, 0, 0, (leaf * 7 % 2 ? -1 : 1) * 2.2);
    }
  });
}

let landShell;
let landGlow;
let seaShell;
let seaGlow;

function buildLand() {
  return facets(add => {
    archRocks(add, land);
    // A rocky hill over the passage, built like the igloo's dome.
    const center = [0, 0, -1.85];
    const radii = [wallX + 0.06, 3.2, 2.05];
    const rows = [10, 14, 16, 18, 18, 18];
    rows.slice(0, -1).forEach((blocks, row) => {
      const height = Math.PI / (2 * rows.length);
      const theta = Math.PI / 2 - (row + 1) * height;
      const step = Math.PI * 2 / blocks;
      for (let brick = 0; brick < blocks; brick++) {
        const phi = (brick + (row % 2 ? 0.5 : 0)) * step;
        const mid = theta + height / 2;
        const point = [
          center[0] - Math.cos(phi + step / 2) * Math.sin(mid) * radii[0],
          center[1] + Math.cos(mid) * radii[1],
          center[2] + Math.sin(phi + step / 2) * Math.sin(mid) * radii[2]
        ];
        if (point[2] > center[2] && point[1] < shoulder + archRise + 0.12 && Math.abs(point[0]) < wallX + 0.1) continue;
        const wedge = new THREE.SphereGeometry(1, 3, 2, phi + 0.015, step - 0.03, theta + 0.01, height - 0.02);
        add(wedge, land.rock[(row * 3 + brick) % 4], ...center, ...radii);
        wedge.dispose();
      }
    });
    const cap = new THREE.SphereGeometry(1, 12, 2, 0, Math.PI * 2, 0, Math.PI / 12 - 0.01);
    add(cap, land.moss[1], ...center, ...radii);
    cap.dispose();
    // Moss and grass blanket the top of the hill and the arch.
    const blanket = [[0, 3.05, -1.85, 1.6], [-0.7, 2.7, -1.2, 0.9], [0.7, 2.75, -1.3, 0.95], [-0.5, 2.9, -2.6, 1.0],
      [0.55, 2.85, -2.5, 1.0], [0, 2.95, front - 0.3, 1.3], [-0.95, 2.4, 0.2, 0.7], [0.95, 2.4, 0.15, 0.7]];
    blanket.forEach(([x, y, z, s], i) => add(rock, land.moss[i % 4], x, y, z, s * 1.1, s * 0.35, s * 0.9, 0, i * 0.9));
    for (let i = 0; i < 14; i++) {
      const x = -1.05 + i * 0.16;
      add(cone, land.leaves[i % 4], x, 3.05 + jitter(i, 0.12), front - 0.25 + jitter(i + 5, 0.3), 0.07, 0.3, 0.07,
        jitter(i, 0.4) - 0.2, 0, jitter(i + 2, 0.5) - 0.25);
    }
    lianas(add, land.vine, land.leaves);
    // Ferns and stones at the foot of the piers.
    for (const side of [-1, 1]) {
      // Fronds lean outward, away from the passage.
      for (let leaf = 0; leaf < 6; leaf++) {
        const angle = -1.2 + leaf * 0.48;
        add(cone, land.leaves[leaf % 4], side * (wallX - 0.04 + Math.abs(Math.cos(angle)) * 0.04), 0.2, front + 0.14 + Math.sin(angle) * 0.14,
          0.09, 0.42, 0.035, Math.sin(angle) * 0.6, 0, -side * 0.25);
      }
      add(pebble, land.rock[side > 0 ? 2 : 0], side * (wallX + 0.02), 0.08, front + 0.32, 0.22, 0.16, 0.2, 0.3, side);
    }
    // Mossy stone slab carrying the tunnel sign.
    add(box, land.rock[3], 0, 3.14, front + 0.02, 2.2, 0.56, 0.08);
    add(rock, land.moss[2], -0.9, 3.42, front - 0.02, 0.5, 0.16, 0.2);
    add(rock, land.moss[0], 0.75, 3.4, front - 0.02, 0.6, 0.16, 0.2);
  });
}

// Tiny pale flowers in the moss.
function buildLandGlow() {
  return facets(add => {
    for (const [x, y, z] of [[-0.55, 2.98, front - 0.1], [0.3, 3.02, front - 0.15], [0.9, 2.55, 0.3], [-1.0, 2.5, 0.25], [0.1, 3.2, -1.4]]) {
      add(pebble, 0xfff3c4, x, y, z, 0.06, 0.04, 0.06);
    }
  });
}

// Mother-of-pearl ribs of the giant shells.
const nacre = [0xf6dccb, 0xeab3a2, 0xf4e8dc, 0xdc9c8e];

// A scallop fanned out from its hinge, ribs narrow at the hinge.
function scallop(add, x, y, z, length, spread, ribs, thickness = 0.1) {
  for (let rib = 0; rib < ribs; rib++) {
    const angle = -spread + rib * (2 * spread / (ribs - 1));
    const [dx, dy] = [Math.sin(angle), Math.cos(angle)];
    const width = length * spread * 2.1 / ribs;
    add(cone, nacre[rib % 2], x + dx * length / 2, y + dy * length / 2, z + (rib % 2) * 0.02,
      width, length, thickness, 0, 0, Math.PI - angle);
    // Wavy rim: a rounded tip at the end of each rib.
    add(pebble, nacre[(rib % 2) + 2], x + dx * length * 0.97, y + dy * length * 0.97, z + 0.01,
      width * 0.95, width * 0.6, thickness * 0.9, 0, 0, -angle);
  }
  // The two little ears at the hinge.
  add(box, nacre[3], x, y + 0.04, z + 0.03, length * 0.36, length * 0.12, thickness * 1.2);
}

// A spiral conch standing at the foot of a pier, its tip leaning outward.
function conch(add, x, z, side) {
  for (let turn = 0; turn < 5; turn++) {
    const size = 0.34 - turn * 0.06;
    add(pebble, nacre[turn % 2 ? 1 : 0], x + side * turn * 0.025, 0.16 + turn * 0.13, z, size, size * 0.62, size, 0, turn * 0.8, -side * 0.15);
  }
  add(cone, nacre[2], x + side * 0.14, 0.86, z, 0.1, 0.22, 0.1, 0, 0, -side * 0.3);
  add(pebble, nacre[1], x - side * 0.02, 0.2, z + 0.16, 0.2, 0.26, 0.08, 0.2);
}

function buildSea() {
  return facets(add => {
    // Piers of stacked shells and reef stone.
    for (const side of [-1, 1]) {
      for (let course = 0; course < 6; course++) {
        for (const [z, d] of [[back + 0.25, 0.55], [front - 0.25, 0.55]]) {
          const i = course * 4 + (z > 0 ? 1 : 0) + (side > 0 ? 2 : 0);
          const shell = course % 2 === 0;
          add(shell ? pebble : rock, shell ? nacre[i % 4] : sea.rock[i % sea.rock.length], side * (wallX + jitter(i, 0.02)),
            0.17 + course * 0.31, z, 0.27, 0.36, d, jitter(i, 0.2), 0, jitter(i + 3, 0.15));
        }
      }
    }
    // The arch: a band of ribbed nacre with a scalloped crest.
    for (const [z, d] of [[back + 0.25, 0.55], [front - 0.25, 0.55]]) {
      for (let i = 0; i < 11; i++) {
        const theta = (i + 0.5) * Math.PI / 11;
        add(pebble, nacre[(i + (z > 0 ? 0 : 1)) % 4], wallX * Math.cos(theta), shoulder + archRise * Math.sin(theta), z,
          0.42, 0.3, d, 0, 0, Math.PI / 2 + theta);
      }
    }
    for (let i = 0; i < 13; i++) {
      const theta = 0.12 + i * (Math.PI - 0.24) / 12;
      add(cone, nacre[i % 2 ? 1 : 3], (wallX + 0.1) * Math.cos(theta), shoulder + (archRise + 0.12) * Math.sin(theta), front - 0.05,
        0.14, 0.2, 0.1, 0, 0, theta - Math.PI / 2);
    }
    // A giant scallop crowns the arch behind the sign.
    scallop(add, 0, shoulder + archRise - 0.2, front + 0.03, 1.15, 1.2, 11);
    // Kelp swaying up the outside of the piers.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = side * (wallX + 0.04 + Math.abs(jitter(i, 0.04)));
        const height = 0.8 + jitter(i + side, 0.5);
        for (let piece = 0; piece < 3; piece++) {
          add(box, sea.moss[(i + piece) % 3], x + side * Math.sin(piece + i) * 0.03, height * (piece + 0.5) / 3,
            back + 0.1 + i * 0.22, 0.06, height / 3 + 0.03, 0.02, 0, 0, -side * Math.abs(Math.sin(piece * 1.3 + i)) * 0.2);
        }
      }
      conch(add, side * (wallX - 0.02), front + 0.24, side);
    }
    // Corals tufted on the crest and a starfish clinging to a pier.
    const corals = [[-1.08, 2.45, 0.35], [1.05, 2.5, 0.3], [-1.24, 1.5, 0.3], [1.24, 1.25, 0.25]];
    corals.forEach(([x, y, z], i) => {
      for (let branch = 0; branch < 4; branch++) {
        const angle = branch * 1.6 + i;
        add(cone, sea.coral[(i + branch) % 4], x + Math.cos(angle) * 0.05, y + 0.1, z + Math.sin(angle) * 0.05,
          0.07, 0.26, 0.07, Math.sin(angle) * 0.5, 0, Math.cos(angle) * 0.5 - Math.sign(x) * 0.3);
      }
    });
    for (let arm = 0; arm < 5; arm++) {
      const angle = arm * Math.PI * 2 / 5;
      add(cone, sea.starfish[0], -1.2 + Math.cos(angle) * 0.08, 0.95 + Math.sin(angle) * 0.08, front + 0.05,
        0.07, 0.17, 0.03, 0, 0, angle - Math.PI / 2);
    }
    // Small scallops and pebbles on the sand.
    for (const side of [-1, 1]) {
      scallop(add, side * 1.24, 1.96, front + 0.04, 0.2, 0.9, 7, 0.05);
      add(pebble, sea.rock[2], side * (wallX - 0.05), 0.06, front + 0.4, 0.18, 0.12, 0.18, 0.3, side);
    }
  });
}

// Glowing pearls along the arch, where the metal gate had its lamps.
function buildSeaGlow() {
  return facets(add => {
    for (let i = 0; i < 9; i++) {
      const theta = (i + 0.5) * Math.PI / 9;
      add(pebble, i % 2 ? 0xb4f5d6 : 0xeafcff, (wallX - 0.02) * Math.cos(theta), shoulder + (archRise - 0.02) * Math.sin(theta),
        front + 0.06, 0.1, 0.1, 0.1);
    }
    add(pebble, 0xffffff, 0, shoulder + archRise - 0.12, front + 0.12, 0.2, 0.2, 0.2);
    for (const side of [-1, 1]) {
      add(pebble, 0xeafcff, side * 1.24, 1.99, front + 0.09, 0.08, 0.08, 0.08);
      add(pebble, 0xb4f5d6, side * (wallX + 0.06), 0.5, front + 0.33, 0.1, 0.07, 0.07);
    }
  });
}

function portal(geometry, glow, name) {
  const group = new THREE.Group();
  group.name = name;
  const body = new THREE.Mesh(geometry, shaded);
  body.castShadow = body.receiveShadow = true;
  group.add(body, new THREE.Mesh(glow, glowing));
  return group;
}

export function createCavePortal(underwater = false) {
  if (underwater) {
    seaShell ??= buildSea();
    seaGlow ??= buildSeaGlow();
    return portal(seaShell, seaGlow, 'Seashell arch tunnel exit');
  }
  landShell ??= buildLand();
  landGlow ??= buildLandGlow();
  return portal(landShell, landGlow, 'Mossy cave tunnel entrance');
}

// Where the tunnel sign hangs on each cave.
export const CAVE_SIGN_POSITION = [0, 3.14, front + 0.065];
export const SEA_CAVE_SIGN_POSITION = [0, 3.02, front + 0.16];
