import * as THREE from '../../../core/three.js';
import { batch, tint } from './ArchGeometry.js';
import { facets } from './SceneryGeometry.js';

const plank = new THREE.BoxGeometry(1, 1, 1);
const spar = new THREE.CylinderGeometry(0.44, 0.53, 1, 7);
const ironRing = new THREE.TorusGeometry(1, 0.16, 5, 12);
const sides = [-1, 1];
const oak = [0x705544, 0x826849, 0x987754, 0x634b3b];
const iron = 0x465b56;
const stations = [
  [-6.4, 0.06, 3.13, 0.82], [-5.4, 0.89, 2.83, 0.39], [-4.0, 1.61, 2.59, 0.22],
  [-2.4, 1.96, 2.47, 0.04], [-0.8, 2.14, 2.41, 0], [0.8, 2.18, 2.45, 0],
  [2.4, 2.09, 2.58, 0.14], [3.9, 1.88, 2.79, 0.33], [5.1, 1.52, 3.02, 0.68]
];

function hullPoint([z, beam, rail, keel], side, height) {
  return [side * beam * Math.sin(height * Math.PI / 2), THREE.MathUtils.lerp(keel, rail, height), z];
}

export function createTunnelWreck(collapsed, material) {
  const vessel = new THREE.Group();
  vessel.name = 'Shipwreck';
  const skin = batch();
  const ribs = collapsed ? stations.slice(0, 7) : stations;
  const nearBank = collapsed ? 1 : -1;
  function missing(side, bay, row) {
    return side === nearBank && ((bay === 2 && row > 3) || (bay === 3 && row > 1) ||
      (bay === 4 && row > 2) || (collapsed && bay === 5 && row > 0));
  }
  for (const side of sides) {
    for (let bay = 0; bay < ribs.length - 1; bay++) {
      const first = ribs[bay], next = ribs[bay + 1];
      for (let row = 0; row < 7; row++) {
        if (missing(side, bay, row)) continue;
        const low = (row + 0.035) / 7, high = (row + 0.952) / 7;
        const color = row === 5 ? 0x406d60 : oak[(bay + row * 3) % oak.length];
        skin.quad(hullPoint(first, side, low), hullPoint(next, side, low),
          hullPoint(next, side, high), hullPoint(first, side, high),
          tint(color, 0.69 + row * 0.045), tint(color, 0.83 + row * 0.038));
      }
    }
  }

  if (!collapsed) {
    // The remains of the sail hang from the yard and leave the mast visible.
    const bottom = [[-1.85, 3.95, 0.34], [-1.46, 3.85, 0.51], [-1.37, 4.30, 0.52],
      [-1.09, 3.67, 0.63], [-0.65, 3.73, 0.74], [-0.48, 4.16, 0.68], [-0.25, 4.29, 0.64]];
    for (let panel = 0; panel < bottom.length - 1; panel++) {
      const a = bottom[panel], b = bottom[panel + 1];
      const upper = point => [point[0] + 0.26, 5.34 + point[0] * 0.087, 0.03];
      const canvas = tint(0xa6a386, panel % 2 ? 0.81 : 0.96);
      skin.quad(a, b, upper(b), upper(a), canvas, tint(0xb7b19a));
    }
  }
  const hull = skin.mesh();
  hull.material.dispose();
  hull.material = material;
  vessel.add(hull);

  const up = new THREE.Vector3(0, 1, 0), direction = new THREE.Vector3();
  const quaternion = new THREE.Quaternion(), rotation = new THREE.Euler();
  const details = facets(add => {
    function timber(a, b, width, color, shape = plank) {
      direction.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const length = direction.length();
      rotation.setFromQuaternion(quaternion.setFromUnitVectors(up, direction.divideScalar(length)));
      add(shape, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2,
        width, length + 0.018, width, rotation.x, rotation.y, rotation.z);
    }
    for (const side of sides) {
      for (let bay = 0; bay < ribs.length - 1; bay++) {
        const first = ribs[bay], next = ribs[bay + 1];
        if (!missing(side, bay, 6)) {
          timber(hullPoint(first, side, 1), hullPoint(next, side, 1), 0.19, oak[3]);
        }
        for (const level of [0.17, 0.41, 0.68]) {
          const foot = hullPoint(first, side * 0.96, level);
          const shoulder = hullPoint(first, side * 0.96, level + 0.25);
          timber(foot, shoulder, 0.13, oak[2]);
        }
      }
    }
    for (let row = 0; row < 19; row++) {
      const z = -4.15 + row * 0.44;
      const tornDeck = (!collapsed && row > 6 && row < 13) || (collapsed && row > 9);
      if (tornDeck && row % 4 === 1) continue;
      const width = Math.min(3.43, 2.85 + (z + 4.15) * 0.22) * (tornDeck ? 0.48 : 1);
      add(plank, oak[row % oak.length], tornDeck ? -nearBank * 0.83 : 0, 1.98 + row * 0.016,
        z, width, 0.10, 0.39, 0.025, tornDeck ? 0.23 * Math.sin(row) : 0, 0);
    }
    const mastBase = [0.08, 1.76, 0.05];
    const mastTip = collapsed ? [-2.96, 3.55, -0.87] : [0.48, 5.74, 0.15];
    timber(mastBase, mastTip, 0.31, oak[2], spar);
    if (!collapsed) {
      timber([-2.28, 5.14, 0.07], [1.32, 5.58, 0.04], 0.145, oak[1], spar);
      timber(mastTip, [1.78, 2.62, 3.90], 0.037, 0x39463d, spar);
      timber([0.38, 5.31, 0.12], [0.05, 2.76, -5.46], 0.036, 0x425344, spar);
      // Stern cabin with gaps between the uprights and remnants of the roof.
      for (const side of sides) {
        for (const z of [3.13, 3.98, 4.65]) {
          timber([side * 1.28, 2.22, z], [side * 1.23, 3.88 - z * 0.12, z], 0.19, oak[1]);
        }
      }
      for (let board = 0; board < 4; board++) {
        add(plank, oak[(board + 1) % oak.length], 0.17, 3.48 - board * 0.016, 3.08 + board * 0.32,
          2.68 - board * 0.12, 0.12, 0.26, 0.09, board * 0.05, 0.07);
      }
    }
    const anchorX = nearBank * 1.24;
    timber([anchorX, 2.45, -4.46], [anchorX * 1.08, 1.24, -4.36], 0.12, iron, spar);
    timber([anchorX, 2.09, -4.75], [anchorX, 2.09, -4.17], 0.10, iron);
    for (const side of sides) {
      timber([anchorX, 1.24, -4.36], [anchorX, 1.52, -4.36 + side * 0.43], 0.11, iron, spar);
      timber([anchorX, 1.52, -4.36 + side * 0.43], [anchorX, 1.70, -4.36 + side * 0.54], 0.16, iron);
    }
    add(ironRing, iron, anchorX, 2.48, -4.48, 0.15, 0.15, 0.13, 0, Math.PI / 2);
    for (let fragment = 0; fragment < 9; fragment++) {
      const x = (fragment % 2 ? -1 : 1) * (1.72 + (fragment % 4) * 0.43);
      add(plank, oak[fragment % oak.length], x, 0.42 + (fragment % 3) * 0.13,
        (fragment - 4) * 0.92, 0.24, 0.11, 0.84 + (fragment % 3) * 0.33,
        Math.sin(fragment) * 0.45, fragment * 1.12, fragment * 0.22);
    }
  });
  vessel.add(new THREE.Mesh(details, material));
  return vessel;
}
