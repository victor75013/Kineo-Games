/* --------------------------------------------------
   Fichier : src/modes/runner/entities/ThemedObstacleMesh.js
   Rôle    : Obstacles adaptés à l'ambiance (neige, nuit, pluie)
             dans la même facture que ceux des ruines
   Qui le modifie : Direction Artistique 3D / Modeleur Runner

   Les trois familles gardent leurs boîtes de collision : on saute
   l'obstacle bas, on glisse sous le haut, on esquive le bloc. Seul
   le visuel change avec le décor, comme pour les ruines.
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { facets } from './SceneryGeometry.js';

const box = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.IcosahedronGeometry(0.5, 1);
const lump = new THREE.DodecahedronGeometry(0.5, 0);
const post = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
const log = new THREE.CylinderGeometry(0.5, 0.5, 1, 9).rotateZ(Math.PI / 2);
const cone = new THREE.ConeGeometry(0.5, 1, 7);
const octa = new THREE.OctahedronGeometry(0.5, 0);
const shaded = new THREE.MeshLambertMaterial({ vertexColors: true });
const glowing = new THREE.MeshBasicMaterial({ vertexColors: true });
const halo = new THREE.MeshBasicMaterial({
  color: 0xff9a3c, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending
});
const haloGeometry = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);


// Geometries are built once per look, then shared by every obstacle.
const cache = new Map();
function geometry(key, build) {
  if (!cache.has(key)) cache.set(key, facets(build));
  return cache.get(key);
}

function mesh(key, build, material = shaded) {
  const part = new THREE.Mesh(geometry(key, build), material);
  part.castShadow = material === shaded;
  part.receiveShadow = material === shaded;
  return part;
}

// A cylinder leaning from a base point on the ground toward the centre.
function lean(add, shape, color, baseRadius, angle, height, topRadius, thickness) {
  const run = baseRadius - topRadius;
  const length = Math.hypot(run, height);
  const tilt = Math.atan2(run, height);
  const mid = (baseRadius + topRadius) / 2;
  add(shape, color, Math.cos(angle) * mid, height / 2, Math.sin(angle) * mid,
    thickness, length, thickness, 0, -angle, tilt);
}

/* ---------------- Neige ----------------
   The bright snowy valley: the white of the scenery's snow caps, ice that
   leans toward the valley's teal sky, warm knitted accents. Built with the
   care of the ruins (faceted chunks, one mesh, telling details), but only
   snow and ice, no wood. */

// Packed snow, lit to shadowed (the scenery's snow is 0xf2f8ff).
const drift = [0xf2f8ff, 0xe2eef6, 0xcfe0ec, 0xb3cbdc];
// Ice blocks, pale to deep, tinted by the valley's teal.
const frost = [0xe2f6f7, 0xc2e8ec, 0xa2d8de, 0x86c4cd];
const coal = 0x3a2f2a;

function snowDrift(variant) {
  const { geo: [width, , depth] } = RUNNER_CONFIG.obstacles.low;
  const flip = variant === 1 ? -1 : 1;
  return mesh(`snow-low-${variant}`, add => {
    // Wind-carved drift: a long base, two shoulders and a curling crest.
    add(lump, drift[3], 0, 0.1, 0.03, width * 1.1, 0.26, depth * 1.3, 0, 0.12);
    add(lump, drift[1], flip * -0.5, 0.34, 0, 1.08, 0.62, depth * 1.05, 0.1, 0.3, 0.05);
    add(lump, drift[0], flip * 0.46, 0.4, -0.02, 1.12, 0.7, depth, -0.08, -0.4, -0.06);
    add(lump, drift[2], 0.02, 0.52, 0.06, 0.92, 0.56, depth * 0.86, 0.2, 0.8);
    add(lump, drift[0], flip * -0.12, 0.72, -0.05, 0.64, 0.32, 0.58, 0.1, 1.2);
    add(lump, drift[1], flip * 0.3, 0.7, 0.12, 0.42, 0.18, 0.4, -0.2, 0.4, flip * 0.3);
    // Blue shadow where the drift meets the track.
    add(lump, drift[3], 0, 0.02, 0.32, width * 0.9, 0.05, 0.3);
    // Ice shards breaking through the snow.
    const shards = [[-0.74, 0.42, 0.22, 0.42, 0.3], [0.66, 0.48, -0.1, 0.48, -0.35], [0.12, 0.62, 0.28, 0.36, 0.12]];
    shards.forEach(([x, y, z, h, roll], i) => {
      if (variant === 2 && i === 1) return;
      add(octa, frost[(i + variant) % 4], flip * x, y, z, 0.16, h, 0.16, 0.2, i, flip * roll);
      add(octa, frost[0], flip * (x + 0.1), y - 0.12, z + 0.05, 0.09, h * 0.5, 0.09, -0.1, i, flip * (roll - 0.4));
    });
    if (variant === 2) {
      // Snowballs stacked by children, ready for a fight.
      for (const [x, y, z, s] of [[0.62, 0.2, 0.34, 0.26], [0.86, 0.2, 0.3, 0.24], [0.74, 0.4, 0.32, 0.22]]) {
        add(ball, drift[0], x, y, z, s, s * 0.92, s);
      }
    }
  });
}

function iglooArch(variant) {
  const cfg = RUNNER_CONFIG.obstacles.high;
  const depth = cfg.barGeo[2] * 1.1;
  return mesh(`snow-high-${variant}`, add => {
    // Two staggered courses of ice bricks on each edge of the lane.
    for (const side of [-1, 1]) {
      for (let course = 0; course < 3; course++) {
        for (const [z, d] of [[-depth / 4, depth / 2], [depth / 4, depth / 2]]) {
          const shift = (course + (z > 0 ? 1 : 0)) % 2 ? 0.03 : -0.03;
          add(box, frost[(course * 2 + (z > 0 ? 1 : 0) + variant) % 4], side * (1.06 + shift), 0.17 + course * 0.33,
            z, 0.32, 0.3, d * 0.94, 0, shift, 0);
        }
      }
      add(lump, drift[2], side * 1.14, 0.06, 0.1, 0.52, 0.2, depth * 1.3);
    }
    // Vault: two rings of curved bricks. The inside never drops below the slide height.
    const rx = 1.06;
    const ry = 0.6;
    const blocks = 9;
    for (const [z, offset] of [[-depth / 4, 0], [depth / 4, 0.5]]) {
      for (let i = 0; i < blocks; i++) {
        const theta = (i + 0.5 + offset * (i < blocks - 1 ? 1 : 0)) * Math.PI / blocks;
        const x = rx * Math.cos(theta);
        const y = cfg.minY + ry * Math.sin(theta);
        const tangent = Math.atan2(ry * Math.cos(theta), -rx * Math.sin(theta));
        add(box, frost[(i + (offset ? 2 : 0) + variant) % 4], x, y, z, 0.37, 0.3, depth / 2 * 0.94, 0, 0, tangent);
      }
    }
    // Snow resting on the vault, thicker in the middle.
    add(lump, drift[0], 0, cfg.minY + ry + 0.12, 0, 1.5, 0.3, depth * 1.08, 0, 0.2);
    for (const side of [-1, 1]) {
      add(lump, drift[1], side * 0.62, cfg.minY + 0.5, 0, 0.78, 0.26, depth * 1.06, 0, side * 0.3, -side * 0.65);
      add(lump, drift[0], side * 1.0, cfg.minY + 0.12, 0, 0.4, 0.22, depth * 1.04, 0, 0, -side * 1.1);
    }
    // Icicles along the front, tips kept above the slide height.
    [-0.66, -0.4, -0.14, 0.16, 0.42, 0.66].forEach((x, i) => {
      const inside = cfg.minY + (ry - 0.15) * Math.sin(Math.acos(x / rx));
      const length = [0.22, 0.14, 0.26, 0.18, 0.24, 0.12][(i + variant) % 6];
      add(cone, frost[i % 2], x, inside - length / 2, depth / 2 - 0.05, 0.07, length, 0.07, Math.PI, 0, 0);
    });
  });
}

function snowman(group, variant) {
  const cfg = RUNNER_CONFIG.obstacles.block;
  const [width, height, depth] = cfg.geo;
  const knit = [0xb8573a, 0x3f7b76, 0xd89545][variant];
  const knitLight = [0xf2d5a5, 0xf2d5a5, 0x855435][variant];
  const base = mesh(`snow-block-base-${variant}`, add => {
    // Drift heaped around the base, as wide as the lane.
    add(lump, drift[3], 0, 0.08, 0.02, width * 1.06, 0.22, depth * 1.1, 0, 0.1);
    add(lump, drift[1], -0.62, 0.22, 0.04, 0.82, 0.46, depth * 0.86, 0.1, 0.4);
    add(lump, drift[2], 0.64, 0.2, -0.02, 0.78, 0.42, depth * 0.84, -0.1, -0.5);
    add(ball, drift[0], 0, 0.72, 0, 1.15, 1.1, 1.1);
    add(lump, drift[1], 0.3, 0.32, 0.42, 0.4, 0.2, 0.3, 0.3, 0.5);
    for (const y of [0.62, 0.92]) add(lump, coal, 0, y, 0.55, 0.1, 0.1, 0.07);
  });
  // The top half (body, arms, head) is the part that falls off in a crash.
  const top = mesh(`snow-block-top-${variant}`, add => {
    add(ball, drift[0], 0, -0.2, 0, 0.86, 0.84, 0.84);
    add(lump, coal, 0, -0.16, 0.42, 0.08, 0.08, 0.06);
    // Snow arms with knitted mittens, raised as if waving.
    for (const side of [-1, 1]) {
      add(ball, drift[1], side * 0.56, -0.08, 0, 0.5, 0.22, 0.22, 0, 0, side * 0.5);
      add(ball, drift[1], side * 0.86, 0.12, 0, 0.3, 0.18, 0.18, 0, 0, side * 1.0);
      add(ball, knit, side * 1.0, 0.26, 0, 0.2, 0.22, 0.17);
      add(ball, knit, side * 0.93, 0.34, 0.03, 0.08, 0.1, 0.08);
    }
    // Scarf with a striped tail.
    add(post, knit, 0, 0.17, 0, 0.62, 0.13, 0.62);
    add(box, knit, 0.18, -0.03, 0.29, 0.14, 0.34, 0.05, 0, 0, 0.15);
    for (const y of [-0.1, 0.02]) add(box, knitLight, 0.18 + y * 0.15, y, 0.315, 0.145, 0.04, 0.01, 0, 0, 0.15);
    add(ball, drift[0], 0, 0.43, 0, 0.56, 0.54, 0.54);
    for (const side of [-1, 1]) add(lump, coal, side * 0.1, 0.5, 0.25, 0.06, 0.07, 0.05);
    for (let i = 0; i < 5; i++) add(lump, coal, -0.12 + i * 0.06, 0.34 - Math.sin(i * Math.PI / 4) * 0.04, 0.26, 0.035, 0.035, 0.03);
    add(cone, 0xe8843c, 0, 0.43, 0.37, 0.08, 0.26, 0.08, Math.PI / 2, 0, 0);
    // Knitted beanie with a pompom.
    add(ball, knit, 0, 0.66, 0, 0.5, 0.34, 0.5);
    add(post, knitLight, 0, 0.6, 0, 0.52, 0.07, 0.52);
    add(ball, knitLight, 0, 0.86, 0, 0.16, 0.16, 0.16);
  });
  top.position.y = height * 0.75;
  group.userData.topCrate = top;
  group.add(base, top);
}

/* ---------------- Nuit ----------------
   A night forest swarming with life: thick moss, forest mushrooms with a
   few glowing ones, ivy, fireflies, a great bonfire or a jungle tree. */

const moss = [0x2f5a35, 0x3f7040, 0x557f3f, 0x6b8f45];
const leaves = [0x163029, 0x1b3b36, 0x24504a, 0x2e6152];
const bark = [0x4a3122, 0x5a3a26, 0x3b2a24];
const glowCaps = [0x6ff0ff, 0x9dff8a, 0xc48bff];
const fireflyColor = [0xd8ff7a, 0xffe27a, 0xb8ffb0];
const blooms = [0xff6fd8, 0x6ff7e8, 0xffd36a];

// A forest mushroom: 'cep' (brown cap), 'agaric' (red with white dots).
function mushroom(add, kind, x, y, z, size = 1, lean = 0) {
  const stem = kind === 'cep' ? 0xe6dcc0 : 0xf2eee4;
  add(post, stem, x, y + 0.06 * size, z, 0.07 * size, 0.12 * size, 0.07 * size, 0, 0, lean);
  if (kind === 'cep') {
    add(ball, 0x7a4a2a, x - lean * 0.05, y + 0.14 * size, z, 0.22 * size, 0.1 * size, 0.22 * size, 0, 0, lean);
    add(ball, 0xcbb38a, x - lean * 0.05, y + 0.115 * size, z, 0.18 * size, 0.03 * size, 0.18 * size, 0, 0, lean);
  } else {
    add(ball, 0xc8322c, x - lean * 0.05, y + 0.14 * size, z, 0.24 * size, 0.11 * size, 0.24 * size, 0, 0, lean);
    for (const [dx, dz] of [[-0.05, 0.05], [0.05, -0.02], [0, 0.08], [0.06, 0.06], [-0.06, -0.04]]) {
      add(lump, 0xfaf6ee, x + dx * size - lean * 0.05, y + 0.185 * size, z + dz * size, 0.03 * size, 0.015 * size, 0.03 * size);
    }
  }
}

function mossyLog(group, variant) {
  const { geo: [width, height, depth] } = RUNNER_CONFIG.obstacles.low;
  const radius = height * 0.43;
  const cy = radius + 0.01;
  const top = cy + radius;
  group.add(mesh(`night-low-${variant}`, add => {
    // Fallen trunk with bark ridges, a broken branch and ringed cut ends.
    add(log, bark[variant], 0, cy, 0, width * 0.97, radius * 2, depth * 0.95, 0, 0.03 * (variant - 1));
    for (let i = 0; i < 5; i++) {
      const angle = -0.9 + i * 0.45;
      add(box, 0x2f2018, -0.1 + (i % 2) * 0.2, cy + Math.cos(angle) * radius, Math.sin(angle) * radius,
        width * 0.7, 0.02, 0.025, angle);
    }
    add(log, bark[(variant + 1) % 3], 0.32, cy + 0.2, 0.3, 0.32, 0.12, 0.12, 0, -0.9, 0.5);
    for (const side of [-1, 1]) {
      add(log, 0xb78a5c, side * width * 0.487, cy, 0, 0.03, radius * 1.84, depth * 0.88);
      add(log, 0x8f6a44, side * width * 0.49, cy, 0, 0.03, radius * 1.1, depth * 0.52);
    }
    // Thick moss over the top of the trunk, in layers, with hanging strands.
    for (let i = 0; i < 13; i++) {
      const x = -0.86 + i * 0.143;
      const angle = Math.sin(i * 1.7 + variant) * 0.75;
      const size = 0.2 + ((i * 5 + variant) % 4) * 0.04;
      add(lump, moss[(i + variant) % 4], x, cy + Math.cos(angle) * radius, Math.sin(angle) * radius,
        size + 0.06, size * 0.5, size + 0.02, angle, i);
    }
    [-0.7, -0.35, 0.1, 0.45, 0.78].forEach((x, i) => {
      const length = 0.16 + (i % 3) * 0.07;
      add(box, moss[(i + 1) % 4], x, cy + radius * 0.55 - length / 2, radius * 0.85, 0.035, length, 0.02, 0.15);
    });
    // Ferns and moss at the foot of the log.
    for (const [x, z, s] of [[-0.95, 0.35, 1], [0.92, -0.32, 0.8], [-0.2, 0.46, 0.7]]) {
      for (let leaf = 0; leaf < 4; leaf++) {
        add(cone, moss[leaf % 4], x + Math.cos(leaf * 1.6) * 0.08, 0.12 * s, z + Math.sin(leaf * 1.6) * 0.08,
          0.07 * s, 0.32 * s, 0.03, Math.cos(leaf * 1.6) * 0.6, leaf * 1.6, Math.sin(leaf * 1.6) * 0.6);
      }
    }
    // Forest mushrooms on top and around the trunk.
    const caps = [
      ['agaric', -0.55, top - 0.03, 0.12, 1.1, 0.1], ['cep', -0.36, top - 0.04, 0.2, 0.8, -0.15],
      ['cep', 0.5, top - 0.03, 0.05, 1.05, 0.05], ['agaric', 0.66, 0, 0.5, 1.4, 0.2],
      ['cep', -0.78, 0, 0.48, 1.25, -0.1], ['agaric', 0.15, 0, 0.52, 0.9, 0]
    ];
    caps.forEach(([kind, x, y, z, size, lean], i) => {
      if ((i + variant) % 6 === 5) return;
      mushroom(add, kind, x, y, z, size, lean);
    });
  }));
  // A few tiny glowing caps so the log reads in the dark.
  group.add(mesh(`night-low-glow-${variant}`, add => {
    for (const [x, y, z, s] of [[0.1, top - 0.02, 0.22, 1], [0.2, top - 0.03, 0.12, 0.7], [-0.1, cy, radius * 0.95, 0.8],
      [0.95, 0.04, 0.3, 1.1], [0.84, 0.04, 0.42, 0.7]]) {
      add(post, 0xd8f4ee, x, y + 0.03 * s, z, 0.025 * s, 0.06 * s, 0.025 * s);
      add(ball, glowCaps[variant], x, y + 0.07 * s, z, 0.09 * s, 0.045 * s, 0.09 * s);
    }
  }, glowing));
}

function stringLights(group, variant) {
  const cfg = RUNNER_CONFIG.obstacles.high;
  const [width] = cfg.barGeo;
  const low = cfg.minY + 0.1;
  const sag = (x, top) => top - (1 - x * x) * (top - low);
  group.add(mesh(`night-high-${variant}`, add => {
    // Mossy posts wrapped in ivy, and a branch laid across them.
    for (const x of cfg.postPositionsX) {
      add(post, bark[(variant + 1) % 3], x, cfg.maxY / 2, 0, 0.18, cfg.maxY, 0.18, 0, 0, Math.sign(x) * 0.05);
      for (let i = 0; i < 9; i++) {
        const angle = i * 1.4;
        add(lump, moss[i % 4], x + Math.sign(x) * Math.abs(Math.cos(angle)) * 0.08, 0.15 + i * 0.19, Math.sin(angle) * 0.1,
          0.12, 0.08, 0.12, 0.3, angle);
      }
    }
    add(log, bark[variant], 0, cfg.maxY - 0.1, 0, width + 0.1, 0.2, 0.2, 0, 0, 0.03);
    for (let i = 0; i < 8; i++) {
      add(lump, moss[(i + variant) % 4], -0.95 + i * 0.27, cfg.maxY + 0.01, (i % 2 ? 0.04 : -0.04), 0.3, 0.1, 0.24, 0, i);
    }
    // A leafy vine garland sagging between the posts.
    for (const [top, z] of [[cfg.maxY - 0.22, 0.12], [cfg.maxY - 0.36, -0.08]]) {
      for (let i = 0; i < 10; i++) {
        const x0 = -1 + i * 0.2;
        const x1 = x0 + 0.2;
        const y0 = sag(x0, top);
        const y1 = sag(x1, top);
        add(box, 0x24402c, (x0 + x1) / 2, (y0 + y1) / 2, z, Math.hypot(0.2, y1 - y0), 0.025, 0.025,
          0, 0, Math.atan2(y1 - y0, 0.2));
        const leafX = x0 + 0.1;
        add(cone, leaves[(i + variant) % 4], leafX, sag(leafX, top) - 0.04, z + 0.02, 0.1, 0.12, 0.03,
          0.2, 0, Math.PI + (i % 2 ? 0.5 : -0.5));
      }
    }
    // Ivy strands hanging from the branch.
    for (const [x, length] of [[-0.78, 0.32], [-0.45, 0.2], [0.42, 0.24], [0.8, 0.34]]) {
      add(box, 0x24402c, x, cfg.maxY - 0.2 - length / 2, 0.05, 0.02, length, 0.02);
      add(cone, leaves[2], x, cfg.maxY - 0.2 - length, 0.06, 0.09, 0.1, 0.03, 0, 0, Math.PI);
    }
  }));
  // Fireflies caught in the garland, and a few glowing blooms.
  group.add(mesh(`night-high-glow-${variant}`, add => {
    for (const [top, z, offset] of [[cfg.maxY - 0.22, 0.12, 0], [cfg.maxY - 0.36, -0.08, 0.1]]) {
      for (let i = 0; i < 9; i++) {
        const x = -0.8 + i * 0.2 + offset - 0.05;
        add(ball, fireflyColor[(i + variant) % 3], x, sag(x, top) - 0.05, z, 0.06, 0.06, 0.06);
      }
    }
    for (const [x, y] of [[-0.6, 1.5], [0.05, 1.56], [0.62, 1.48]]) {
      add(ball, blooms[variant], x, y, 0.14, 0.12, 0.08, 0.06);
      add(ball, 0xfff6c8, x, y, 0.17, 0.04, 0.04, 0.03);
    }
  }, glowing));
}

// Firefly swarm drifting around an obstacle.
function fireflies(group, count, radius, low, high, phase) {
  const swarm = new THREE.Group();
  const flies = Array.from({ length: count }, (_, i) => {
    const fly = new THREE.Mesh(ball, glowing.clone());
    fly.material.vertexColors = false;
    fly.material.color.setHex(fireflyColor[i % 3]);
    fly.scale.setScalar(0.055);
    swarm.add(fly);
    return { fly, angle: i * 2.4 + phase, speed: 0.35 + (i % 5) * 0.08, height: low + ((i * 37) % 100) / 100 * (high - low),
      reach: radius * (0.6 + ((i * 53) % 100) / 250) };
  });
  group.add(swarm);
  return time => {
    for (const { fly, angle, speed, height, reach } of flies) {
      const a = angle + time * speed;
      fly.position.set(Math.cos(a) * reach, height + Math.sin(time * 1.3 + angle) * 0.15, Math.sin(a) * reach * 0.6);
      fly.scale.setScalar(0.04 + 0.03 * (Math.sin(time * 3 + angle * 2) * 0.5 + 0.5));
    }
  };
}

function bonfire(group, variant) {
  const { geo: [, height] } = RUNNER_CONFIG.obstacles.block;
  group.add(mesh(`night-block-${variant}`, add => {
    for (let i = 0; i < 13; i++) {
      const angle = i * Math.PI * 2 / 13;
      add(lump, i % 2 ? 0x6b6258 : 0x857868, Math.cos(angle) * 0.86, 0.12, Math.sin(angle) * 0.52,
        0.3, 0.24, 0.28, 0, angle);
    }
    // A tall teepee of logs, charred where the flames lick them.
    for (let i = 0; i < 7; i++) {
      lean(add, post, i % 2 ? 0x3a2418 : bark[i % 3], 0.72, i * Math.PI * 2 / 7 + variant, 1.45, 0.08, 0.14);
    }
    add(lump, 0x2a1a14, 0, 0.1, 0, 1.0, 0.16, 0.7);
    // Firewood stacked beside the fire.
    for (const [x, y, z] of [[-0.95, 0.1, 0.42], [-0.82, 0.1, 0.48], [-0.89, 0.24, 0.45]]) {
      add(log, bark[1], x, y, z, 0.5, 0.13, 0.13, 0, Math.PI / 2);
    }
  }));
  const flames = new THREE.Group();
  flames.add(mesh(`night-block-flame`, add => {
    add(cone, 0xfb4823, 0, 1.08, 0, 0.95, 2.05, 0.95);
    add(cone, 0xff7431, -0.22, 0.72, 0.12, 0.5, 1.2, 0.5, 0, 0, 0.25);
    add(cone, 0xff7431, 0.24, 0.7, -0.08, 0.48, 1.1, 0.48, 0, 0, -0.22);
    add(cone, 0xffa636, 0, 0.9, 0.04, 0.62, 1.5, 0.62);
    add(cone, 0xffe6a2, 0, 0.62, 0.06, 0.3, 0.75, 0.3);
  }, glowing));
  const sparks = new THREE.Group();
  const embers = Array.from({ length: 10 }, (_, i) => {
    const ember = new THREE.Mesh(lump, glowing.clone());
    ember.material.vertexColors = false;
    ember.material.color.setHex(i % 2 ? 0xffc65d : 0xff7431);
    ember.scale.setScalar(0.05);
    sparks.add(ember);
    return { ember, offset: i / 10, angle: i * 2.1 };
  });
  const glow = new THREE.Mesh(haloGeometry, halo.clone());
  glow.position.y = 0.03;
  glow.scale.setScalar(1.7);
  // Two burning logs crossed on top fall off in a crash.
  const crown = mesh(`night-block-crown`, add => {
    add(log, 0x3a2418, 0, 0, 0, 0.9, 0.14, 0.14, 0, 0.7, 0.15);
    add(log, 0x3a2418, 0, 0.06, 0, 0.9, 0.14, 0.14, 0, -0.7, -0.12);
    add(lump, 0xff7431, 0.3, 0.02, 0.25, 0.1, 0.08, 0.1);
  });
  crown.position.y = height * 0.75;
  group.userData.topCrate = crown;
  group.add(flames, sparks, glow, crown);
  const phase = variant * 2.3;
  group.userData.animate = time => {
    const flicker = Math.sin(time * 9 + phase) * 0.07 + Math.sin(time * 15 - phase) * 0.04;
    flames.scale.set(1 + flicker * 0.5, 1 + flicker * 1.4, 1 - flicker * 0.4);
    flames.rotation.y = time * 0.8;
    glow.material.opacity = 0.3 + flicker;
    for (const { ember, offset, angle } of embers) {
      const rise = (time * 0.45 + offset) % 1;
      ember.position.set(Math.cos(angle + rise * 3) * 0.3 * rise, 1.2 + rise * 1.4, Math.sin(angle + rise * 3) * 0.2 * rise);
      ember.scale.setScalar(0.05 * (1 - rise));
    }
  };
}

function jungleTree(group, variant) {
  const { geo: [, height] } = RUNNER_CONFIG.obstacles.block;
  group.add(mesh(`night-block-tree-${variant}`, add => {
    // Buttress roots spreading across the lane.
    for (let i = 0; i < 6; i++) {
      lean(add, post, bark[i % 3], 1.0 - (i % 2) * 0.15, i * Math.PI / 3 + 0.3, 0.7, 0.22, 0.16);
    }
    // Twisting trunk in two pieces, with ridges and moss.
    add(post, bark[0], 0, 0.8, 0, 0.62, 1.6, 0.6, 0.04, 0, 0.05);
    add(post, bark[1], 0.06, 2.1, 0, 0.5, 1.2, 0.48, -0.03, 0.4, -0.1);
    for (let i = 0; i < 4; i++) {
      add(box, 0x2f2018, Math.cos(i * 1.6) * 0.29, 1.1, Math.sin(i * 1.6) * 0.28, 0.03, 1.6, 0.03, 0, i * 1.6, 0.05);
    }
    for (const [y, angle] of [[0.5, 0.4], [1.3, 2.1], [1.9, 4.2]]) {
      add(lump, moss[(variant + Math.round(y)) % 4], Math.cos(angle) * 0.3, y, Math.sin(angle) * 0.3, 0.28, 0.22, 0.2, 0, angle);
    }
    // Deep canopy above the runner.
    const crown = [[0, 3.1, 0, 1.6], [-0.85, 2.85, 0.15, 1.1], [0.85, 2.9, -0.1, 1.15], [-0.4, 3.5, -0.2, 1.0],
      [0.45, 3.45, 0.25, 1.0], [0, 2.7, 0.55, 0.9], [0.1, 2.75, -0.55, 0.9]];
    crown.forEach(([x, y, z, s], i) => add(lump, leaves[(i + variant) % 4], x, y, z, s, s * 0.6, s * 0.85, 0, i * 0.7));
    // Lianas hanging from the canopy.
    for (const [x, z, bottom] of [[-0.95, 0.3, 1.5], [-0.55, 0.45, 1.85], [0.7, 0.4, 1.6], [1.0, -0.2, 1.75]]) {
      add(box, 0x24402c, x, (2.6 + bottom) / 2, z, 0.025, 2.6 - bottom, 0.025);
      add(cone, leaves[3], x, bottom, z, 0.1, 0.14, 0.03, 0, 0, Math.PI);
    }
  }));
  group.add(mesh(`night-block-tree-glow-${variant}`, add => {
    // Glowing shelf fungi on the trunk, blooms in the canopy and on lianas.
    for (const [y, angle, s] of [[0.7, 0.9, 1], [0.95, 1.1, 0.7], [1.6, 3.4, 0.9]]) {
      add(ball, glowCaps[variant], Math.cos(angle) * 0.34, y, Math.sin(angle) * 0.34, 0.26 * s, 0.05 * s, 0.16 * s, 0, -angle);
    }
    for (const [x, y, z, c] of [[-0.95, 1.6, 0.32, 0], [0.7, 1.7, 0.42, 1], [-0.6, 2.55, 0.75, 1], [0.8, 2.6, 0.5, 0],
      [0.2, 2.45, 0.8, 2], [-1.2, 2.7, 0.1, 2]]) {
      add(ball, blooms[(c + variant) % 3], x, y, z, 0.13, 0.09, 0.09);
    }
  }, glowing));
  // A low branch, heavy with leaves, snaps off in a crash.
  const branch = mesh(`night-block-branch-${variant}`, add => {
    add(log, bark[2], 0.45, 0, 0.1, 0.8, 0.12, 0.12, 0, -0.35, 0.25);
    add(lump, leaves[(variant + 2) % 4], 0.85, 0.12, 0.25, 0.55, 0.32, 0.45, 0, 0.4);
    add(lump, leaves[(variant + 1) % 4], 0.7, 0.2, 0.0, 0.4, 0.25, 0.35, 0, 1.3);
  });
  branch.position.y = height * 0.75;
  group.userData.topCrate = branch;
  const glow = new THREE.Mesh(haloGeometry, halo.clone());
  glow.material.color.setHex(0x6ff7e8);
  glow.material.opacity = 0.16;
  glow.position.y = 0.03;
  glow.scale.setScalar(1.3);
  group.add(branch, glow);
  group.userData.animate = fireflies(group, 14, 1.3, 0.5, 2.6, variant);
}

// The tall night obstacle is either a great bonfire or a jungle tree.
function campfire(group, variant) {
  if (variant === 1) jungleTree(group, variant);
  else bonfire(group, variant);
}

/* ---------------- Pluie / temps couvert ----------------
   The same valley as on sunny days, under the rain: its warm timber and
   cream ropes, tarps in the valley's teal, ochre and rust, paving stones
   to hold them down, puddles reflecting the grey sky. */

const sack = [0xc9a877, 0xb99566, 0xd6b789];
const sodden = 0x8f7350;
const tarpCloth = [0x3f7b76, 0xd89545, 0x8a533e];
const straw = [0xe0bd6a, 0xd2aa58, 0xe8c97f];
const timber = RUNNER_THEME.obstacles.low.map(({ bark }) => bark);
const rope = RUNNER_THEME.obstacles.low[0].rope;
const stones = RUNNER_THEME.track.paving;
const puddle = 0x6f8288;
const ripple = 0xa9bcc0;

function addPuddle(add, x, z, width, depth) {
  add(post, puddle, x, 0.01, z, width, 0.02, depth);
  add(post, ripple, x - width * 0.18, 0.022, z + depth * 0.1, width * 0.22, 0.004, depth * 0.22);
  add(post, puddle, x - width * 0.18, 0.024, z + depth * 0.1, width * 0.17, 0.004, depth * 0.17);
}

function sandbags(variant) {
  const { geo: [width, , depth] } = RUNNER_CONFIG.obstacles.low;
  return mesh(`storm-low-${variant}`, add => {
    addPuddle(add, 0.1, 0.18, width * 1.25, depth * 1.6);
    // Bags laid like bricks, each with its tied ear.
    [-0.75, -0.25, 0.25, 0.75].forEach((x, i) => {
      add(lump, sack[(i + variant) % 3], x, 0.2, 0, 0.56, 0.38, depth * 0.82, 0.05, 0.08 * (i - 1.5), 0.04);
      add(lump, sodden, x, 0.07, 0.02, 0.54, 0.12, depth * 0.84, 0, 0.08 * (i - 1.5));
      add(lump, rope, x + 0.27, 0.22, 0.12, 0.09, 0.11, 0.09, 0.4);
    });
    [-0.5, 0, 0.5].forEach((x, i) => {
      add(lump, sack[(i + variant + 1) % 3], x, 0.55, -0.02, 0.56, 0.36, depth * 0.78, -0.05, -0.1 * (i - 1), -0.03);
      add(lump, rope, x - 0.27, 0.56, 0.1, 0.08, 0.1, 0.08, 0.4);
    });
    if (variant === 1) {
      // A weathered plank laid across the top.
      add(box, timber[2], 0.1, 0.77, 0.02, 1.5, 0.07, 0.24, 0, 0.06, 0.03);
      add(box, rope, -0.45, 0.78, 0.02, 0.05, 0.09, 0.27, 0, 0.06, 0.03);
    } else {
      add(lump, sack[variant], variant ? 0.2 : -0.2, 0.8, 0, 0.5, 0.22, depth * 0.6, 0.1, 0.5);
    }
  });
}

function tarp(variant) {
  const cfg = RUNNER_CONFIG.obstacles.high;
  const depth = cfg.barGeo[2];
  const color = tarpCloth[variant];
  const inner = Math.abs(cfg.postPositionsX[0]) - 0.08;
  const ridge = cfg.maxY - 0.04;
  const eave = cfg.minY + 0.2;
  const reach = depth / 2;
  const slope = Math.hypot(ridge - eave, reach);
  const angle = Math.atan2(ridge - eave, reach);
  const strips = 8;
  const stripWidth = inner * 2 / strips;
  return mesh(`storm-high-${variant}`, add => {
    // Two timber posts carrying a round ridge pole, the tops tied with rope.
    for (const x of cfg.postPositionsX) {
      add(post, timber[(variant + 1) % 3], x, ridge / 2, 0, 0.15, ridge, 0.15);
      add(post, rope, x, ridge - 0.12, 0, 0.18, 0.05, 0.18);
      add(post, rope, x, ridge - 0.2, 0, 0.18, 0.05, 0.18);
      add(post, rope, x, 0.45, 0, 0.17, 0.04, 0.17);
      add(lump, stones[x > 0 ? 1 : 3], x, 0.06, 0.12, 0.3, 0.14, 0.24, 0, x);
      add(lump, puddle, x - Math.sign(x) * 0.05, 0.012, 0.1, 0.5, 0.025, 0.46);
    }
    add(log, timber[variant], 0, ridge, 0, 2.18, 0.12, 0.12);
    // A striped awning thrown over the pole, sagging a little in the middle.
    for (let strip = 0; strip < strips; strip++) {
      const x = -inner + (strip + 0.5) * stripWidth;
      const sag = 0.06 * (1 - (x / inner) ** 2);
      const tone = strip % 2 ? 0xe9dcc0 : color;
      for (const side of [-1, 1]) {
        const y = (ridge + 0.07 + eave) / 2 - sag;
        add(box, tone, x, y, side * reach / 2, stripWidth + 0.01, 0.03, slope + 0.03, side * angle, 0, 0);
      }
      // Scalloped valance along the front and back edges.
      for (const side of [-1, 1]) {
        add(cone, tone, x, eave - 0.06 - sag, side * (reach + 0.01), stripWidth * 0.9, 0.14, 0.03, Math.PI);
      }
    }
    // Guy ropes from the corners of the awning to the posts.
    for (const x of [-1, 1]) {
      for (const side of [-1, 1]) {
        const from = [x * inner, eave, side * reach];
        const to = [x * (inner + 0.06), ridge - 0.35, side * 0.06];
        const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
        add(box, rope, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2,
          0.02, length, 0.02, Math.atan2(to[2] - from[2], to[1] - from[1]), 0, 0);
      }
    }
  });
}

// Round hay bales lying along the path: rolled straw, net bands, a
// spiral on each face.
const drum = new THREE.CylinderGeometry(0.5, 0.5, 1, 16).rotateX(Math.PI / 2);
function roundBale(add, x, y, radius, length, tone, variant) {
  add(drum, straw[tone % 3], x, y, 0, radius * 2, radius * 2, length);
  for (let ring = 1; ring <= 3; ring++) {
    const r = radius * (1 - ring * 0.22);
    add(drum, straw[(tone + ring) % 3], x, y, length / 2 + ring * 0.006, r * 2, r * 2, 0.02);
  }
  add(drum, 0xc79f52, x, y, length / 2 + 0.024, radius * 0.24, radius * 0.24, 0.02);
  // Net bands around the roll.
  for (const z of [-length * 0.3, length * 0.3]) add(drum, 0xd9cfb8, x, y, z, radius * 2 + 0.02, radius * 2 + 0.02, 0.05);
  // Loose wisps poking out of the face.
  for (let wisp = 0; wisp < 5; wisp++) {
    const a = wisp * 1.3 + variant + x;
    add(cone, straw[(wisp + 1) % 3], x + Math.cos(a) * radius * 0.85, y + Math.sin(a) * radius * 0.85, length / 2,
      0.04, 0.2, 0.04, Math.PI / 2 - 0.3, 0, a - Math.PI / 2);
  }
}

const strapGeometry = new THREE.TorusGeometry(1, 0.035, 4, 18, Math.PI * 0.8).rotateZ(Math.PI * 0.1);

function hayBales(group, variant) {
  const cfg = RUNNER_CONFIG.obstacles.block;
  const [width, height, depth] = cfg.geo;
  const low = width / 4;
  const length = depth - 0.1;
  const top = 0.62;
  const topY = low + Math.sqrt((low + top) ** 2 - low ** 2);
  group.add(mesh(`storm-block-${variant}`, add => {
    addPuddle(add, 0.25, 0.4, width * 1.1, depth * 1.15);
    roundBale(add, -low, low, low, length, variant, variant);
    roundBale(add, low, low, low, length, variant + 1, variant);
    // Wedges keep the bales from rolling, straw scattered on the ground.
    for (const side of [-1, 1]) add(box, timber[2], side * (width / 2 - 0.08), 0.07, 0.25, 0.14, 0.14, 0.4, 0, 0, side * 0.5);
    for (let wisp = 0; wisp < 6; wisp++) {
      add(box, straw[wisp % 3], -0.7 + wisp * 0.3, 0.012, depth / 2 + 0.12 + (wisp % 2) * 0.1, 0.22, 0.012, 0.03, 0, wisp * 0.9);
    }
  }));
  // The top bale with its tarp and straps tumbles off in a crash.
  const crate = mesh(`storm-block-top-${variant}`, add => {
    const y = topY - height * 0.75;
    roundBale(add, 0, y, top, length, variant + 2, variant);
    // The tarp follows the roll over the top and hangs down the sides.
    const cloth = tarpCloth[(variant + 1) % 3];
    const pieces = 10;
    const [from, to] = [0.35, Math.PI - 0.35];
    for (let piece = 0; piece < pieces; piece++) {
      const theta = from + (piece + 0.5) * (to - from) / pieces;
      const r = top + 0.03;
      add(box, cloth, Math.cos(theta) * r, y + Math.sin(theta) * r, 0,
        r * (to - from) / pieces + 0.02, 0.025, length * 0.82, 0, 0, theta - Math.PI / 2);
    }
    for (const side of [-1, 1]) {
      const r = top + 0.03;
      const theta = side > 0 ? from : to;
      const edge = [Math.cos(theta) * r, y + Math.sin(theta) * r];
      add(box, cloth, edge[0] + side * 0.03, edge[1] - 0.12, 0, 0.025, 0.26, length * 0.82, 0, 0, side * 0.12);
    }
    // Two straps over the tarp, tied off with rope.
    for (const z of [-length * 0.22, length * 0.22]) {
      add(strapGeometry, rope, 0, y, z, top + 0.06, top + 0.06, 1);
    }
  });
  crate.position.y = height * 0.75;
  group.userData.topCrate = crate;
  group.add(crate);
}

/* ---------------- Sous-marin ----------------
   The tunnel's riverbed: coral reefs, sea arches and sunken Atlantean statues in the
   teal water, with nacre and glowing pearls to catch the eye. */

const reef = RUNNER_THEME.tunnel.stones;
const weed = RUNNER_THEME.tunnel.reeds;
const coral = [0xe58a7a, 0xf0a65f, 0xc7739e, 0xf2c4a0];
const nacre = [0xf4e6d8, 0xe8cdb8, 0xd9a98f, 0xf7efe6];
const starfishColors = RUNNER_THEME.tunnel.starfish;
const pearl = 0xe6fbff;

// A branching coral: a fan of short cones.
function coralTuft(add, color, x, y, z, size = 1) {
  for (let branch = 0; branch < 5; branch++) {
    const angle = branch * 1.26;
    add(cone, color, x + Math.cos(angle) * 0.05 * size, y + 0.12 * size, z + Math.sin(angle) * 0.04 * size,
      0.07 * size, 0.3 * size, 0.07 * size, Math.sin(angle) * 0.45, 0, Math.cos(angle) * 0.45);
  }
}

// A scallop shell: ribs fanning out from the hinge.
function scallop(add, x, y, z, size, tilt = 0, yaw = 0) {
  for (let rib = 0; rib < 7; rib++) {
    const angle = -0.9 + rib * 0.3;
    add(cone, nacre[rib % 2], x + Math.sin(angle + tilt) * 0.09 * size, y + Math.cos(angle + tilt) * 0.09 * size, z,
      0.07 * size, 0.2 * size, 0.03 * size, 0, yaw, -(angle + tilt));
  }
}

function starfish(add, color, x, y, z, size = 1, pitch = -Math.PI / 2) {
  for (let arm = 0; arm < 5; arm++) {
    const angle = arm * Math.PI * 2 / 5;
    add(cone, color, x + Math.cos(angle) * 0.07 * size, y, z + Math.sin(angle) * 0.07 * size,
      0.06 * size, 0.16 * size, 0.025 * size, pitch, -angle + Math.PI / 2, 0);
  }
}

function coralReef(group, variant) {
  const { geo: [width, , depth] } = RUNNER_CONFIG.obstacles.low;
  group.add(mesh(`sea-low-${variant}`, add => {
    // Rocky base of the reef.
    add(lump, reef[1], 0, 0.14, 0, width * 1.02, 0.3, depth * 1.1, 0, 0.2);
    add(lump, reef[0], -0.48, 0.32, 0.02, 0.9, 0.48, depth * 0.95, 0.1, 0.5);
    add(lump, reef[2], 0.46, 0.3, -0.03, 0.95, 0.46, depth * 0.9, -0.1, -0.4);
    // Brain coral and branching corals on top.
    add(ball, coral[(variant + 3) % 4], -0.1, 0.55, 0.02, 0.48, 0.34, 0.44);
    for (let i = 0; i < 3; i++) add(box, 0xd99e86, -0.1, 0.56 + i * 0.05 - 0.05, 0.2, 0.36 - i * 0.06, 0.015, 0.02);
    [[-0.66, 0.5, 0.06, 1.1], [0.32, 0.5, 0.08, 1.0], [0.72, 0.42, -0.06, 0.9]].forEach(([x, y, z, s], i) => {
      coralTuft(add, coral[(i + variant) % 4], x, y, z, s);
    });
    // Shells and a starfish resting on the rock.
    scallop(add, 0.12, 0.38, depth * 0.48, 1.2, 0, 0);
    scallop(add, -0.8, 0.2, depth * 0.45, 0.9, 0.3, 0);
    starfish(add, starfishColors[variant], 0.55, 0.36, depth * 0.47, 1.1, 0);
    // Seaweed swaying at the ends.
    for (const side of [-1, 1]) {
      for (let piece = 0; piece < 3; piece++) {
        add(box, weed[(piece + variant) % 3], side * 0.94 + Math.sin(piece) * 0.03, 0.15 + piece * 0.22, 0.1,
          0.05, 0.25, 0.02, 0, 0, Math.sin(piece * 1.7) * 0.25);
      }
    }
  }));
  group.add(mesh(`sea-low-glow-${variant}`, add => {
    for (const [x, y, z] of [[-0.66, 0.84, 0.06], [0.32, 0.82, 0.08], [0.72, 0.72, -0.06]]) {
      add(ball, 0xb4f5d6, x, y, z, 0.07, 0.07, 0.07);
    }
    add(ball, pearl, 0.12, 0.4, depth * 0.5, 0.06, 0.06, 0.06);
  }, glowing));
}

function seaArch(group, variant) {
  const cfg = RUNNER_CONFIG.obstacles.high;
  const depth = cfg.barGeo[2];
  group.add(mesh(`sea-high-${variant}`, add => {
    // Two rocky pillars crusted with coral.
    for (const side of [-1, 1]) {
      for (let course = 0; course < 4; course++) {
        add(lump, reef[(course + (side > 0 ? 1 : 0)) % 3], side * 1.08, 0.2 + course * 0.36, (course % 2 ? 0.04 : -0.04),
          0.32, 0.42, depth * 0.95, 0.1 * course, 0.12 * side, 0.1);
      }
      coralTuft(add, coral[(variant + (side > 0 ? 1 : 2)) % 4], side * 1.12, 0.05, depth * 0.45, 0.9);
      scallop(add, side * 1.1, 0.8, depth * 0.52, 1.0, side * 0.3);
    }
    // The arch, its inside kept above the slide height.
    const rx = 1.08;
    const ry = 0.62;
    for (let i = 0; i < 9; i++) {
      const theta = (i + 0.5) * Math.PI / 9;
      add(lump, reef[(i + variant) % 3], rx * Math.cos(theta), cfg.minY + 0.12 + ry * Math.sin(theta), 0,
        0.44, 0.34, depth * 0.95, 0, 0.1, Math.PI / 2 + theta);
    }
    // Corals and a starfish on top, short seaweed hanging inside.
    [[-0.5, 1.72, 0.05], [0.15, 1.8, -0.05], [0.65, 1.68, 0.06]].forEach(([x, y, z], i) => {
      coralTuft(add, coral[(i + variant + 1) % 4], x, y, z, 0.9);
    });
    starfish(add, starfishColors[(variant + 1) % 3], -0.1, cfg.minY + 0.5, depth * 0.5, 1.2, 0);
    for (const x of [-0.6, -0.2, 0.3, 0.68]) {
      const inside = cfg.minY + 0.12 + (ry - 0.17) * Math.sin(Math.acos(x / rx));
      add(box, weed[1], x, inside - 0.07, depth * 0.3, 0.04, 0.14, 0.02);
    }
  }));
  group.add(mesh(`sea-high-glow-${variant}`, add => {
    for (const [x, y] of [[-0.5, 2.02], [0.15, 2.1], [0.65, 1.98]]) add(ball, 0xb4f5d6, x, y, 0.05, 0.07, 0.07, 0.07);
    for (const side of [-1, 1]) add(ball, pearl, side * 1.1, 0.84, depth * 0.56, 0.06, 0.06, 0.06);
  }, glowing));
}

// A sunken Atlantean guardian: weathered marble, verdigris bronze, gold,
// and runes still glowing in the deep.
const marble = [0xdbe6df, 0xc3d4cd, 0xa6bdb6, 0x8ea8a3];
const bronze = 0x4f9a8e;
const gold = 0xd8b45a;
const rune = 0x8ff3e4;
const robe = new THREE.CylinderGeometry(0.34, 0.5, 1, 10);

function atlanteanStatue(group, variant) {
  const cfg = RUNNER_CONFIG.obstacles.block;
  const [width, height, depth] = cfg.geo;
  const lift = height * 0.75;
  group.add(mesh(`sea-block-${variant}`, add => {
    // Stepped plinth with a carved frieze, a corner broken off.
    add(box, marble[2], 0, 0.13, 0, width, 0.26, depth);
    add(box, marble[1], 0, 0.36, 0, width * 0.8, 0.2, depth * 0.84);
    add(box, marble[3], 0, 0.27, 0, width * 0.82, 0.025, depth * 0.86);
    for (let i = 0; i < 6; i++) add(box, marble[0], -0.65 + i * 0.26, 0.36, depth * 0.42 + 0.005, 0.08, 0.12, 0.02);
    add(lump, marble[3], 0.86, 0.3, 0.5, 0.3, 0.2, 0.24, 0.4, 0.6);
    // The guardian's robe, standing on the plinth.
    add(robe, marble[1], 0, 0.9, 0, 0.95, 0.9, 0.75);
    for (let fold = 0; fold < 5; fold++) {
      const x = -0.3 + fold * 0.15;
      add(box, marble[fold % 2 ? 0 : 2], x, 0.88, 0.32 - Math.abs(x) * 0.25, 0.05, 0.86, 0.04, -0.12, 0, x * 0.2);
    }
    add(box, bronze, 0, 1.3, 0, 0.62, 0.08, 0.46);
    // Seaweed, corals and a starfish taking the statue back.
    for (const side of [-1, 1]) {
      for (let piece = 0; piece < 4; piece++) {
        add(box, weed[(piece + variant) % 3], side * (0.9 - piece * 0.02), 0.3 + piece * 0.22, -0.35 + (side > 0 ? 0.1 : 0),
          0.06, 0.25, 0.02, 0, 0, side * Math.sin(piece * 1.4) * 0.25);
      }
      coralTuft(add, coral[(variant + (side > 0 ? 1 : 3)) % 4], side * 0.78, 0.46, depth * 0.3, 0.9);
    }
    starfish(add, starfishColors[variant], -0.55, 0.32, depth * 0.43, 1.1, 0);
    add(lump, 0x4f8a6a, 0.28, 0.48, 0.25, 0.3, 0.08, 0.26);
  }));
  group.add(mesh(`sea-block-runes-${variant}`, add => {
    for (let i = 0; i < 5; i++) add(box, rune, -0.52 + i * 0.26, 0.36, depth * 0.42 + 0.012, 0.1, 0.03, 0.01);
    for (const x of [-0.7, 0, 0.7]) add(octa, rune, x, 0.13, depth / 2 + 0.01, 0.12, 0.12, 0.02);
  }, glowing));

  // The upper body slides off and falls in a crash.
  const top = new THREE.Group();
  top.position.y = lift;
  top.add(mesh(`sea-block-guardian-${variant}`, add => {
    const at = y => y - lift;
    // Chest, shoulders with bronze pauldrons, a gold collar.
    add(ball, marble[0], 0, at(1.56), 0, 0.66, 0.5, 0.44);
    for (const side of [-1, 1]) add(ball, bronze, side * 0.36, at(1.72), 0, 0.3, 0.2, 0.32);
    add(post, gold, 0, at(1.76), 0, 0.42, 0.06, 0.34);
    // Head with a stern face and a gold crown of spikes.
    add(ball, marble[1], 0, at(1.95), 0, 0.3, 0.34, 0.3);
    add(box, marble[2], 0, at(1.93), 0.15, 0.06, 0.1, 0.05);
    add(box, marble[3], 0, at(1.84), 0.14, 0.16, 0.08, 0.05);
    add(post, gold, 0, at(2.07), 0, 0.33, 0.05, 0.33);
    for (let spike = 0; spike < 5; spike++) {
      const a = -1.1 + spike * 0.55;
      add(cone, gold, Math.sin(a) * 0.15, at(2.13), Math.cos(a) * 0.15, 0.05, 0.12 - Math.abs(a) * 0.03, 0.05);
    }
    // One arm raises a trident (or a sceptre), the other holds an orb.
    add(box, marble[1], 0.42, at(1.56), 0.08, 0.13, 0.36, 0.14, 0.4, 0, 0.15);
    add(ball, marble[0], 0.45, at(1.42), 0.2, 0.14, 0.12, 0.14);
    add(post, bronze, 0.45, at(1.28), 0.22, 0.05, 1.64, 0.05);
    if (variant === 1) {
      add(octa, gold, 0.45, at(2.1), 0.22, 0.14, 0.2, 0.14);
    } else {
      add(box, bronze, 0.45, at(1.98), 0.22, 0.3, 0.04, 0.05);
      for (const x of [-0.13, 0, 0.13]) add(cone, bronze, 0.45 + x, at(2.07), 0.22, 0.05, x ? 0.14 : 0.18, 0.05);
    }
    add(box, marble[1], -0.38, at(1.5), 0.14, 0.13, 0.32, 0.14, -0.7, 0, -0.2);
    add(post, gold, -0.33, at(1.32), 0.33, 0.22, 0.03, 0.22);
    add(lump, 0x4f8a6a, -0.2, at(1.75), 0.18, 0.18, 0.05, 0.1, 0.3);
  }));
  top.add(mesh(`sea-block-guardian-glow-${variant}`, add => {
    const at = y => y - lift;
    add(ball, pearl, -0.33, at(1.44), 0.33, 0.2, 0.2, 0.2);
    for (const side of [-1, 1]) add(box, rune, side * 0.065, at(1.98), 0.15, 0.06, 0.025, 0.02);
    add(octa, rune, 0, at(1.57), 0.22, 0.1, 0.14, 0.04);
  }, glowing));
  group.userData.topCrate = top;
  group.add(top);
  const glow = new THREE.Mesh(haloGeometry, halo.clone());
  glow.material.color.setHex(rune);
  glow.material.opacity = 0.18;
  glow.position.y = 0.03;
  glow.scale.setScalar(1.2);
  group.add(glow);
}


function beachObstacle(group, type, variant) {
  const wood = 0xb78657;
  const canvas = [0xeb765b, 0x4ab3ae, 0xe9b950][variant];
  if (type === 'low') {
    group.add(mesh(`Beach surfboards ${variant}`, add => {
      for (const x of [-.63,.63]) {
        add(box, wood, x,.16,0,.13,.32,.61);
        add(box,0x875e43,x,.06,0,.31,.12,.67);
      }
      add(ball,canvas,0,.43,0,1.96,.28,.74,0,0,.10);
      add(ball,0xf5e4bd,.05,.67,-.05,1.63,.23,.55,0,.11,-.13);
      add(box,canvas,-.15,.765,.015,.64,.035,.23,0,.11,-.13);
    }));
  } else if (type === 'high') {
    group.add(mesh(`Beach awning ${variant}`, add => {
      for (const x of [-1.03, 1.03]) {
        add(post, wood, x, 0.87, 0, 0.12, 1.74, 0.14);
        add(box, 0x806344, x, 0.06, 0, 0.26, 0.12, 0.36);
      }
      for (let stripe = 0; stripe < 9; stripe++) {
        const x = (stripe - 4) * 0.248;
        const tint = stripe % 2 ? 0xffefd1 : canvas;
        add(box, tint, x, 1.68, 0, 0.25, 0.085, 0.79);
        add(box, tint, x, 1.38, 0.35, 0.25, 0.61, 0.075, 0.1);
      }
    }));
  } else {
    group.add(mesh('Beach equipment box', add => {
      add(box, 0x8c644c, 0, 0.53, 0, 1.97, 1.06, 1.16);
      for (let slat = 0; slat < 5; slat++) {
        add(box, wood, 0, 0.11 + slat * 0.2, 0.58, 1.9, 0.185, 0.04);
      }
    }));
    const top = new THREE.Group();
    top.position.y = 1.62;
    top.add(mesh(`Beach equipment rack ${variant}`, add => {
      add(box, wood, 0, -0.05, 0, 1.90, 1.04, 1.12);
      for (const x of [-0.58, 0, 0.58]) {
        const tint = x ? canvas : 0x519ca6;
        add(ball, tint, x, 0.01, 0.54, 0.45, 1.14, 0.15, 0, 0, x * 0.22);
        add(box, 0xffecbb, x, 0, 0.615, 0.19, 0.09, 0.04, 0, 0, x * 0.22);
      }
    }));
    group.userData.topCrate = top;
    group.add(top);
  }
}

function harborObstacle(group, type, variant) {
  const accent = [0xe59953,0x4c9a9d,0xc86d59][variant];
  if (type === 'low') {
    group.add(mesh(`harbor-low-${variant}`, add => {
      for (const side of [-1,1]) {
        add(post,0xb99b6f,side*.44,.28,0,.87,.55,.72,0,0,side*.18);
        add(ball,accent,side*.59,.60,-.04,.28,.35,.27);
      }
    }));
  } else if (type === 'high') {
    group.add(mesh(`harbor-high-${variant}`, add => {
      for (const side of [-1,1]) {
        add(post,0x8e6949,side*1.03,.86,0,.15,1.72,.17);
        add(box,accent,side*1.03,1.60,.09,.19,.16,.12);
      }
      add(box,0x8b6a48,0,1.61,0,2.16,.22,.48,0,0,-.045);
      for(let slat=0;slat<10;slat++){
        const x = (slat-4.5)*.198;
        const sag = Math.abs(x) * .10;
        add(box,0xa2a778,x,1.28+sag,.19,.19,.46,.057,0,0,-x*.17);
      }
    }));
  } else {
    function crate(add, height, bottom) {
      add(box,0x846246,0,bottom,0,1.91,height,1.12);
      for (const x of [-.69,0,.69]) {
        add(box,0xb08959,x,bottom,.573,.10,height*.93,.072);
      }
      for (const y of [-.31,.29]) {
        add(box,0xa48d65,0,bottom+y,.608,1.87,.11,.039);
      }
    }
    group.add(mesh('harbor-block-bottom', add => crate(add,1.03,.53)));
    const top = new THREE.Group();
    top.position.y = 1.61;
    top.add(mesh(`harbor-block-top-${variant}`, add => {
      crate(add,1.02,0);
      for (const x of [-.61,0,.58]) add(ball,accent,x,.45,.51,.28,.31,.29);
    }));
    group.userData.topCrate = top;
    group.add(top);
  }
}

export const OBSTACLE_THEMES = ['snow', 'night', 'storm', 'sea', 'beach', 'harbor'];

export function buildThemedObstacle(type, theme, variant = 0) {
  const group = new THREE.Group();
  const cfg = RUNNER_CONFIG.obstacles[type];
  if (theme === 'beach') {
    beachObstacle(group, type, variant);
  } else if (theme === 'harbor') {
    harborObstacle(group, type, variant);
  } else if (theme === 'snow') {
    if (type === 'low') group.add(snowDrift(variant));
    else if (type === 'high') group.add(iglooArch(variant));
    else snowman(group, variant);
  } else if (theme === 'night') {
    if (type === 'low') mossyLog(group, variant);
    else if (type === 'high') stringLights(group, variant);
    else campfire(group, variant);
  } else if (theme === 'sea') {
    if (type === 'low') coralReef(group, variant);
    else if (type === 'high') seaArch(group, variant);
    else atlanteanStatue(group, variant);
  } else {
    if (type === 'low') group.add(sandbags(variant));
    else if (type === 'high') group.add(tarp(variant));
    else hayBales(group, variant);
  }
  group.name = `${theme} ${type} obstacle`;
  const { minY, maxY, hx, hz } = cfg;
  return { mesh: group, hitbox: { minY, maxY, hx, hz } };
}
