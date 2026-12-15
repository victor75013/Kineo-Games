import * as THREE from '../../../core/three.js';
import { RUNNER_THEME } from '../theme/theme.js';

const palette = RUNNER_THEME.ruins.city;
const panel = new THREE.BoxGeometry(1, 1, 1);
const masonry = new THREE.DodecahedronGeometry(0.5, 0);

export function addBurntShops(add, x, z, width, depth, random) {
  const side = Math.sign(x);
  const street = x - side * width * 0.5;
  const [stone, plaster, canopy] = palette.storefront;
  const facade = (color, offset, y, across, height, thickness = 0.22, projection = 0, tilt = 0) => {
    add(panel, color, street - side * projection, y, z + offset, thickness, height, across, 0, 0, tilt * side);
  };
  add(panel, stone, x + side * (width / 2 - 0.18), 2.64, z, 0.34, 5.42, depth);
  add(panel, plaster, x, 2.88, z - depth * 0.49, width, 5.88, 0.29);
  add(panel, stone, x + side * 0.80, 1.65, z + depth * 0.49, width - 1.4, 3.38, 0.34);
  for (const pier of [-0.46, -0.07, 0.42]) facade(stone, pier * depth, 1.43, 0.34, 2.98, 0.41);
  facade(plaster, -0.03, 2.63, depth * 0.94, 0.34, 0.24, 0.13);
  facade(palette.signage, -depth * 0.26, 2.58, depth * 0.30, 0.17, 0.09, 0.29, -0.10);
  for (let tile = 0; tile < 5; tile++) {
    const along = (tile - 2) * depth * 0.047 - depth * 0.26;
    facade(tile === 3 ? palette.storefront[2] : palette.rubble[tile % 3],
      along, 2.59 + tile * 0.009, depth * 0.028, tile === 3 ? 0.085 : 0.054, 0.019, 0.342, -0.10);
  }
  facade(palette.steel, -depth * 0.25, 1.20, depth * 0.31, 1.88, 0.079, -0.24);
  for (let slat = 0; slat < 10; slat++) {
    const bent = slat < 3;
    facade(palette.shutters, -depth * 0.25 - (bent ? depth * 0.027 : 0), 0.44 + slat * 0.16,
      depth * (bent ? 0.24 : 0.31), 0.033, 0.038, bent ? -0.12 : -0.19, bent ? -0.29 : 0);
  }
  for (let rib = 0; rib < 9; rib++) {
    if (rib === 4 || rib === 6 || rib === 7) continue;
    facade(rib % 3 ? canopy : stone, (rib - 4.3) * depth / 10, 2.34 - random() * 0.09,
      0.46, 0.095, 0.95 - random() * 0.29, 0.49, -0.24 - random() * 0.23);
  }
  add(panel, palette.interior, x, 2.98, z - 0.37, width * 0.97, 0.24, depth * 0.65, 0.02, -0.03, 0.12);
  facade(plaster, -depth * 0.10, 3.47, depth * 0.81, 0.68);
  for (const bay of [-0.34, -0.12, 0.12, 0.35]) {
    facade(stone, bay * depth, 4.34, 0.36, bay > 0.2 ? 1.13 : 1.72, 0.34);
    if (bay > 0.2) continue;
    facade(plaster, (bay + 0.10) * depth, 5.19, depth * 0.21, 0.28);
    facade(palette.glassShards[1], (bay + 0.074) * depth, 4.10, 0.35, 0.66, 0.05, -0.09, 0.09);
  }
  facade(stone, -depth * 0.17, 3.67, depth * 0.58, 0.12, 0.91, 0.42, -0.07);
  for (let post = 0; post < 5; post++) {
    facade(palette.steel, (post - 3) * depth * 0.112, 3.91, 0.029, 0.48, 0.035, 0.85, random() * 0.46);
  }
  add(panel, palette.exposedBrick, x + side * 0.43, 5.38, z - depth * 0.21, width * 0.68, 0.19, depth * 0.34,
    -0.12, -0.07, 0.13);
}

export function addRuinedWorkshop(add, x, z, width, depth, random) {
  const side = Math.sign(x);
  const [sheet, concrete, rust] = palette.warehouse;
  const street = x - side * width / 2;
  for (const edge of [-1, 1]) {
    add(panel, concrete, x, 1.41, z + edge * (depth / 2 - 0.13), width, 3.0, 0.30);
    for (let ridge = 0; ridge < 11; ridge++) {
      add(panel, sheet, x + (ridge - 5) * width / 11, 3.42 - ridge * 0.037,
        z + edge * depth / 2, 0.32, 1.06, 0.16);
    }
  }
  add(panel, concrete, x + side * (width / 2 - 0.14), 2.08, z, 0.30, 4.28, depth);
  for (const pier of [-0.46, 0.04, 0.45]) {
    add(panel, concrete, street, 1.67, z + pier * depth, 0.48, 3.52, 0.46);
  }
  add(panel, rust, street, 3.33, z, 0.33, 0.43, depth * 0.97, 0.08);
  for (const bay of [-0.46, 0.04, 0.45]) {
    add(panel, sheet, street - side * 0.252, 1.77, z + bay * depth, 0.056, 2.78, 0.16);
    add(panel, rust, street - side * 0.293, 0.66, z + bay * depth, 0.04, 0.60, 0.13, 0.02);
  }
  add(panel, palette.interior, street + side * 0.43, 1.82, z + depth * 0.24, 0.11, 2.52, depth * 0.32);
  for (let rib = 0; rib < 11; rib++) {
    if (rib < 5 && rib % 2) continue;
    add(panel, rib % 3 === 0 ? rust : sheet, street + side * 0.13, 1.01 + rib * 0.17,
      z + depth * 0.24 + random() * 0.11, 0.14, 0.14, depth * 0.34 - (rib < 5 ? 0.41 : 0));
  }
  for (let truss = 0; truss < 4; truss++) {
    const along = z + (truss - 1.5) * depth / 4;
    add(panel, palette.steel, x, 3.70, along, width, 0.15, 0.19);
    add(panel, rust, x - side * width * 0.25, 4.03, along, width * 0.54, 0.11, 0.12, 0, 0, side * 0.35);
    if (truss % 2 === 0) {
      add(panel, sheet, x + side * width * 0.25, 4.18, along,
        width * 0.55, 0.10, depth * 0.22, 0.04, 0, -side * 0.36);
    }
  }
  const vent = x + side * width * 0.36;
  add(panel, rust, vent, 3.47, z - depth * 0.30, 0.73, 7.1, 0.75, 0.07);
  add(masonry, concrete, vent - side * 0.14, 7.02, z - depth * 0.31, 0.82, 0.51, 0.71, 0.21);
  for (let sheetIndex = 0; sheetIndex < 6; sheetIndex++) {
    add(panel, sheetIndex % 2 ? sheet : rust, street - side * random() * 0.92, 0.14 + random() * 0.21,
      z + (random() - 0.5) * depth, 0.90, 0.067, 0.49 + random() * 0.48, random() * 0.38, random() * 2.7);
  }
}
