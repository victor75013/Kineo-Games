import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { facets } from './SceneryGeometry.js';

const { city, forest, obstacles } = RUNNER_THEME.ruins;
const beam = new THREE.BoxGeometry(1, 1, 1);
const fragment = new THREE.DodecahedronGeometry(0.5, 0);
const log = new THREE.CylinderGeometry(0.42, 0.53, 1, 9).rotateZ(Math.PI / 2);
const stump = new THREE.CylinderGeometry(0.32, 0.56, 1, 8);
const material = new THREE.MeshLambertMaterial({ vertexColors: true });

// Only geometry is shared. Each impact moves its own mesh independently.
const geometries = new Map();
function part(key, build) {
  if (!geometries.has(key)) geometries.set(key, facets(build));
  const mesh = new THREE.Mesh(geometries.get(key), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function lowObstacle(cfg, wooded, variant) {
  const [width, height, depth] = cfg.geo;
  if (wooded) {
    return part(`log-${variant}`, add => {
      add(log, forest.bark[variant], 0, height * 0.45, 0, width - 0.13, height * 0.92, depth * 0.86,
        0.02, -0.07, 0.03);
      add(log, forest.split, 0.90, height * 0.49, -0.05, 0.078, height * 0.75, depth * 0.74, 0, -0.07);
      add(fragment, forest.bark[1], -0.46, height * 0.31, 0.13, 0.24, 0.55, 0.42, 0.24);
      add(fragment, forest.ash[1], 0.42, height * 0.10, 0.09, 0.47, 0.28, 0.44, 0.32);
      add(log, forest.split, -0.29, height * 0.59, depth * 0.28,
        width * 0.59, height * 0.14, depth * 0.16, 0, -0.06, 0.03);
    });
  }
  return part(`slab-${variant}`, add => {
    add(beam, city.rubble[2], 0, 0.12, 0, width, 0.24, depth);
    add(beam, city.concrete[variant], 0.015, 0.46, -0.02, width - 0.18, 0.48, depth * 0.68, 0.06);
    add(fragment, city.exposedBrick, -0.53, 0.68, -0.10, 0.82, 0.47, 0.55, 0.25, 0.2, 0.17);
    add(beam, obstacles.steel, 0.65, 0.76, 0.03, 0.56, 0.063, 0.071, 0.11, 0.17, 0.09);
    for (const x of [-0.56, 0.03, 0.60]) {
      add(beam, obstacles.paint, x, 0.48 + x * 0.04, depth * 0.334, 0.14, 0.28, 0.028, 0, 0, -0.38);
    }
  });
}

function overheadObstacle(cfg, variant) {
  const [width, , depth] = cfg.barGeo;
  return part(`gantry-${variant}`, add => {
    for (const x of cfg.postPositionsX) {
      add(beam, obstacles.steel, x, cfg.postPosY, 0, 0.16, cfg.postGeo[1], 0.25,
        -0.03, 0, Math.sign(x) * 0.086);
      add(beam, obstacles.rust[variant % 2], x, 0.045, 0.07, 0.32, 0.09, 0.44);
    }
    add(beam, obstacles.rust[variant % 2], 0, cfg.barPosY + 0.19, 0, width, 0.27, depth * 0.86, 0.055, 0, -0.025);
    add(beam, obstacles.steel, 0, cfg.barPosY - 0.11, 0.23, width - 0.18, 0.47, 0.22, 0.073, 0, -0.075);
    for (const x of [-0.70, -0.23, 0.28, 0.70]) {
      add(beam, 0xe7b365, x, cfg.barPosY - 0.11 - x * 0.075, 0.355, 0.17, 0.37, 0.025, 0, 0, -0.49);
    }
  });
}

function stackObstacle(group, cfg, wooded, variant) {
  const [width, height, depth] = cfg.geo;
  const half = height / 2;
  const lower = part(`lower-${wooded}-${variant}`, add => {
    for (const side of [-1, 1]) {
      add(wooded ? stump : beam, wooded ? forest.bark[variant] : city.concrete[variant],
        side * width * 0.25, half * 0.51, 0, width * 0.47, half * 1.04, depth * 0.94,
        side * 0.05, side * 0.11, side * 0.095);
      add(fragment, wooded ? forest.soil[1] : city.rubble[2],
        side * width * 0.32, half * 0.29, depth * 0.28, width * 0.27, half * 0.60, depth * 0.46, 0.30);
    }
  });
  const top = part(`top-${wooded}-${variant}`, add => {
    add(fragment, wooded ? forest.bark[0] : city.concrete[(variant + 1) % 4],
      0, 0, 0, width * 0.95, half * 1.13, depth * 0.97, 0.10, 0.14, -0.08);
    for (const side of [-1, 1]) {
      add(log, wooded ? forest.split : obstacles.steel, side * width * 0.22, 0.22, 0.04,
        width * 0.37, 0.085, 0.13, 0.14, -side * 0.39, side * 0.53);
    }
  });
  top.position.y = height * 0.75;
  group.userData.topCrate = top;
  group.add(lower, top);
}

export function buildRuinedObstacle(type, sector, variant = 0) {
  const mesh = new THREE.Group();
  const cfg = RUNNER_CONFIG.obstacles[type];
  const wooded = sector === 'forest';
  if (type === 'low') {
    mesh.name = wooded ? 'Scorched trunk obstacle' : 'Broken concrete slab obstacle';
    mesh.add(lowObstacle(cfg, wooded, variant));
  } else if (type === 'high') {
    mesh.name = 'Bent metal gantry obstacle';
    mesh.add(overheadObstacle(cfg, variant));
  } else {
    mesh.name = wooded ? 'Uprooted stump obstacle' : 'Stack of collapsed masonry obstacle';
    stackObstacle(mesh, cfg, wooded, variant);
  }
  const { minY, maxY, hx, hz } = cfg;
  return { mesh, hitbox: { minY, maxY, hx, hz } };
}
