/* --------------------------------------------------
   Fichier : src/modes/runner/entities/ThemedObstacleMesh.js
   Rôle    : Obstacles adaptés à l'ambiance (neige, nuit, pluie)
   Qui le modifie : Direction Artistique 3D / Modeleur Runner

   Les trois familles gardent leurs boîtes de collision : on saute
   l'obstacle bas, on glisse sous le haut, on esquive le bloc. Seul
   le visuel change avec le décor, comme pour les ruines.
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { facets } from './SceneryGeometry.js';

const box = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.IcosahedronGeometry(0.5, 1);
const lump = new THREE.DodecahedronGeometry(0.5, 0);
const post = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
const log = new THREE.CylinderGeometry(0.5, 0.5, 1, 9).rotateZ(Math.PI / 2);
const cone = new THREE.ConeGeometry(0.5, 1, 7);
const shaded = new THREE.MeshLambertMaterial({ vertexColors: true });
const glowing = new THREE.MeshBasicMaterial({ vertexColors: true });
const halo = new THREE.MeshBasicMaterial({
  color: 0xff9a3c, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending
});
const haloGeometry = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);

const snow = [0xeef6fb, 0xdbe9f3, 0xf7fbff, 0xcfe2ee];
const ice = [0xbfe3f2, 0xa9d6ea, 0xd5eef8];
const scarves = [0xc8323a, 0x1f8a8a, 0xe0a92a];
const mushrooms = [0x6ff0ff, 0xc48bff, 0x9dff8a];
const burlap = [0xa88a5c, 0x9b7f53, 0xb39565];
const tarps = [0x2f6fa8, 0x3d8a5a, 0xc4762b];
const hay = [0xd8b25a, 0xcfa64e, 0xe0bd6a];
const bulbs = [0xffd36a, 0xff8a4c, 0x8cf0a8, 0x7fc8ff, 0xff6f91];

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

/* ---------------- Neige ---------------- */

function snowDrift(variant) {
  const { geo: [width, height, depth] } = RUNNER_CONFIG.obstacles.low;
  return mesh(`snow-low-${variant}`, add => {
    add(ball, snow[1], 0, 0.2, 0, width * 1.07, 0.46, depth * 1.2);
    add(ball, snow[0], -0.46, 0.42, 0.02, 1.15, height * 0.86, depth * 1.05, 0, 0.2);
    add(ball, snow[2], 0.42, 0.48, -0.03, 1.05, height * 0.9, depth, 0, -0.3);
    add(ball, snow[3], 0.04, 0.64, 0, 0.82, 0.5, depth * 0.85);
    add(ball, 0xb9d0e0, 0, 0.03, 0.06, width * 1.1, 0.06, depth * 1.3);
    if (variant === 0) {
      // A red sled half buried in the drift.
      add(box, 0xb8402f, 0.6, 0.6, 0.28, 0.78, 0.06, 0.36, -0.45, 0.3, 0.38);
      for (const side of [-1, 1]) {
        add(box, 0x3a2c25, 0.6 + side * 0.03, 0.56, 0.28 + side * 0.15, 0.82, 0.05, 0.04, -0.45, 0.3, 0.38);
      }
    } else if (variant === 1) {
      // A shovel planted in the snow.
      add(post, 0x8a5a34, -0.6, 0.62, 0.18, 0.06, 0.62, 0.06, 0.25, 0, 0.3);
      add(box, 0x9aa7b0, -0.5, 0.36, 0.25, 0.28, 0.3, 0.04, 0.25, 0, 0.3);
    } else {
      // A fir branch fallen on top.
      for (let i = 0; i < 4; i++) {
        add(cone, 0x2f6b4a, -0.3 + i * 0.22, 0.82, 0.1, 0.26, 0.42, 0.2, 0, 0, Math.PI / 2 + 0.2);
      }
    }
  });
}

function iglooTunnel(variant) {
  const cfg = RUNNER_CONFIG.obstacles.high;
  const depth = cfg.barGeo[2] * 1.1;
  return mesh(`snow-high-${variant}`, add => {
    // Ice walls on both edges, staggered courses.
    for (const side of [-1, 1]) {
      for (let course = 0; course < 3; course++) {
        add(box, ice[(course + variant) % ice.length], side * 1.06, 0.17 + course * 0.33,
          (course % 2 ? 0.05 : -0.05), 0.32, 0.31, depth, 0, 0, 0);
      }
    }
    // Vault of ice blocks: the inside never drops below the slide height.
    const rx = 1.06;
    const ry = 0.6;
    const blocks = 9;
    for (let i = 0; i < blocks; i++) {
      const theta = (i + 0.5) * Math.PI / blocks;
      const x = rx * Math.cos(theta);
      const y = cfg.minY + ry * Math.sin(theta);
      const tangent = Math.atan2(ry * Math.cos(theta), -rx * Math.sin(theta));
      add(box, ice[(i + variant) % ice.length], x, y, 0, 0.39, 0.3, depth, 0, 0, tangent + Math.PI);
    }
    // Snow resting on top.
    add(ball, snow[2], 0, cfg.minY + ry + 0.12, 0, 1.9, 0.34, depth * 1.05);
    add(ball, snow[0], -0.75, cfg.minY + 0.42, 0, 0.7, 0.3, depth * 1.02, 0, 0, 0.7);
    add(ball, snow[0], 0.75, cfg.minY + 0.42, 0, 0.7, 0.3, depth * 1.02, 0, 0, -0.7);
    // Icicles along the front edge, tips kept above the slide height.
    for (const x of [-0.62, -0.25, 0.18, 0.55]) {
      const inside = cfg.minY + (ry - 0.15) * Math.sin(Math.acos(x / rx));
      add(cone, ice[2], x, inside - 0.1, depth / 2 - 0.04, 0.08, 0.2, 0.08, Math.PI, 0, 0);
    }
  });
}

function snowman(group, variant) {
  const cfg = RUNNER_CONFIG.obstacles.block;
  const [width, height, depth] = cfg.geo;
  const scarf = scarves[variant];
  const base = mesh(`snow-block-base-${variant}`, add => {
    add(ball, snow[1], 0, 0.16, 0, width * 1.05, 0.42, depth * 1.05);
    add(ball, snow[0], 0, 0.72, 0, 1.15, 1.12, 1.1);
    for (const y of [0.62, 0.9]) add(ball, 0x2a2a30, 0, y, 0.55, 0.09, 0.09, 0.06);
  });
  // The top half (body, arms, head) is the part that falls off in a crash.
  const top = mesh(`snow-block-top-${variant}`, add => {
    add(ball, snow[2], 0, -0.2, 0, 0.86, 0.84, 0.84);
    add(ball, 0x2a2a30, 0, -0.18, 0.42, 0.08, 0.08, 0.06);
    for (const side of [-1, 1]) {
      add(box, 0x5a3b26, side * 0.62, -0.1, 0, 0.78, 0.06, 0.06, 0, 0, side * 0.42);
      add(box, 0x5a3b26, side * 0.92, 0.1, 0, 0.22, 0.04, 0.04, 0, 0, side * 1.1);
    }
    add(post, scarf, 0, 0.17, 0, 0.62, 0.12, 0.62);
    add(box, scarf, 0.18, -0.02, 0.29, 0.13, 0.34, 0.05, 0, 0, 0.15);
    add(ball, snow[0], 0, 0.42, 0, 0.56, 0.54, 0.54);
    for (const side of [-1, 1]) add(ball, 0x2a2a30, side * 0.1, 0.5, 0.25, 0.06, 0.07, 0.04);
    add(cone, 0xe8772e, 0, 0.42, 0.37, 0.08, 0.26, 0.08, Math.PI / 2, 0, 0);
    add(post, 0x22252b, 0, 0.68, 0, 0.5, 0.04, 0.5);
    add(post, 0x22252b, 0, 0.84, 0, 0.32, 0.3, 0.32);
    add(post, scarf, 0, 0.73, 0, 0.335, 0.06, 0.335);
  });
  top.position.y = height * 0.75;
  group.userData.topCrate = top;
  group.add(base, top);
}

/* ---------------- Nuit ---------------- */

function mossyLog(group, variant) {
  const { geo: [width, height, depth] } = RUNNER_CONFIG.obstacles.low;
  group.add(mesh(`night-low-${variant}`, add => {
    add(log, 0x5a3a26, 0, height * 0.44, 0, width * 0.97, height * 0.86, depth * 0.9, 0, 0.03 * (variant - 1));
    for (const side of [-1, 1]) add(log, 0xb78a5c, side * width * 0.485, height * 0.44, 0, 0.03, height * 0.78, depth * 0.82);
    add(lump, 0x3f5a3a, -0.4, height * 0.86, 0.04, 0.6, 0.16, 0.45);
    add(lump, 0x4a6b40, 0.35, height * 0.84, -0.06, 0.45, 0.14, 0.4);
    for (const [x, z] of [[-0.62, 0.22], [0.08, 0.3], [0.58, 0.18]]) {
      add(post, 0xe8e0c8, x, height * 0.86, z, 0.05, 0.14, 0.05);
    }
  }));
  // Glowing caps light the log in the dark.
  const color = mushrooms[variant];
  group.add(mesh(`night-low-glow-${variant}`, add => {
    for (const [x, z, s] of [[-0.62, 0.22, 1], [0.08, 0.3, 0.8], [0.58, 0.18, 1.15]]) {
      add(ball, color, x, height * 0.95, z, 0.2 * s, 0.09 * s, 0.2 * s);
    }
  }, glowing));
}

function stringLights(group, variant) {
  const cfg = RUNNER_CONFIG.obstacles.high;
  const [width] = cfg.barGeo;
  const sag = (x, top) => top - (1 - (x / 1.0) ** 2) * (top - cfg.minY - 0.1);
  group.add(mesh(`night-high-${variant}`, add => {
    for (const x of cfg.postPositionsX) {
      add(box, 0x6b4a32, x, cfg.maxY / 2 + 0.02, 0, 0.18, cfg.maxY + 0.04, 0.2, 0, 0, Math.sign(x) * 0.05);
    }
    add(box, 0x7a5638, 0, cfg.maxY - 0.12, 0, width, 0.18, 0.22);
    // Two wires: the beam's and a lower one closer to the runner.
    for (const [top, z] of [[cfg.maxY - 0.24, 0.12], [cfg.maxY - 0.4, -0.08]]) {
      for (let i = 0; i < 10; i++) {
        const x0 = -1 + i * 0.2;
        const x1 = x0 + 0.2;
        const y0 = sag(x0, top);
        const y1 = sag(x1, top);
        add(box, 0x1d1a1a, (x0 + x1) / 2, (y0 + y1) / 2, z, Math.hypot(0.2, y1 - y0), 0.015, 0.015,
          0, 0, Math.atan2(y1 - y0, 0.2));
      }
    }
    add(box, 0x1d1a1a, 0, 1.4, 0.12, 0.015, 0.2, 0.015);
  }));
  group.add(mesh(`night-high-glow-${variant}`, add => {
    for (const [top, z, offset] of [[cfg.maxY - 0.24, 0.12, 0], [cfg.maxY - 0.4, -0.08, 0.1]]) {
      for (let i = 0; i < 9; i++) {
        const x = -0.8 + i * 0.2 + offset - 0.05;
        add(ball, bulbs[(i + variant + (offset ? 2 : 0)) % bulbs.length], x, sag(x, top) - 0.06, z, 0.07, 0.1, 0.07);
      }
    }
    // Paper lantern hanging in the middle.
    add(ball, [0xff9b4a, 0xffc75e, 0xff6f6f][variant], 0, 1.22, 0.12, 0.28, 0.32, 0.28);
  }, glowing));
}

function campfire(group, variant) {
  const cfg = RUNNER_CONFIG.obstacles.block;
  const { geo: [width, height] } = cfg;
  group.add(mesh(`night-block-${variant}`, add => {
    for (let i = 0; i < 11; i++) {
      const angle = i * Math.PI * 2 / 11;
      add(lump, i % 2 ? 0x74675b : 0x857868, Math.cos(angle) * 0.74, 0.1, Math.sin(angle) * 0.5,
        0.26, 0.2, 0.24, 0, angle);
    }
    for (let i = 0; i < 5; i++) {
      lean(add, post, i % 2 ? 0x4e2f22 : 0x6a4029, 0.55, i * Math.PI * 2 / 5 + variant, 0.95, 0.06, 0.11);
    }
    // Tripod over the fire, legs reaching the edges of the lane.
    for (let i = 0; i < 3; i++) {
      lean(add, post, 0x5c4030, width * 0.47, Math.PI / 2 + i * Math.PI * 2 / 3, height * 0.98, 0.02, 0.07);
    }
    add(box, 0x2a2a30, 0, height * 0.88, 0, 0.025, 0.24, 0.025);
    // Firewood stacked beside the ring.
    for (const [x, y] of [[-0.86, 0.1], [-0.72, 0.1], [-0.79, 0.24]]) {
      add(log, 0x7a5032, x, y, 0.35, 0.5, 0.13, 0.13, 0, Math.PI / 2);
    }
  }));
  const flames = new THREE.Group();
  flames.add(mesh(`night-block-flame`, add => {
    add(cone, 0xff7431, 0, 0.62, 0, 0.62, 1.05, 0.62);
    add(cone, 0xff9a3c, -0.16, 0.5, 0.1, 0.34, 0.72, 0.34, 0, 0, 0.25);
    add(cone, 0xff9a3c, 0.17, 0.48, -0.06, 0.32, 0.66, 0.32, 0, 0, -0.22);
    add(cone, 0xffc65d, 0, 0.52, 0.04, 0.38, 0.72, 0.38);
    add(cone, 0xfff2b0, 0, 0.42, 0.06, 0.18, 0.4, 0.18);
  }, glowing));
  const glow = new THREE.Mesh(haloGeometry, halo.clone());
  glow.position.y = 0.03;
  glow.scale.setScalar(1.35);
  // The cauldron hanging from the tripod falls off in a crash.
  const pot = mesh(`night-block-pot`, add => {
    add(ball, 0x2b2b30, 0, -0.05, 0, 0.56, 0.46, 0.56);
    add(post, 0x3a3a40, 0, 0.16, 0, 0.5, 0.06, 0.5);
    add(box, 0x3a3a40, 0, 0.3, 0, 0.5, 0.02, 0.02);
  });
  pot.position.y = height * 0.75;
  group.userData.topCrate = pot;
  group.add(flames, glow, pot);
  const phase = variant * 2.3;
  group.userData.animate = time => {
    const flicker = Math.sin(time * 9 + phase) * 0.07 + Math.sin(time * 15 - phase) * 0.04;
    flames.scale.set(1 + flicker * 0.5, 1 + flicker * 1.4, 1 - flicker * 0.4);
    flames.rotation.y = time * 0.8;
    glow.material.opacity = 0.3 + flicker;
  };
}

/* ---------------- Pluie / temps couvert ---------------- */

function sandbags(variant) {
  const { geo: [width, , depth] } = RUNNER_CONFIG.obstacles.low;
  return mesh(`storm-low-${variant}`, add => {
    add(post, 0x4b6272, 0, 0.01, 0.1, width * 1.2, 0.02, depth * 1.5);
    [-0.75, -0.25, 0.25, 0.75].forEach((x, i) => {
      add(ball, burlap[(i + variant) % 3], x, 0.22, 0, 0.56, 0.42, depth * 0.8, 0, 0.08 * (i - 1.5));
      add(lump, 0x7a6243, x + 0.27, 0.24, 0.1, 0.08, 0.1, 0.08);
    });
    [-0.5, 0, 0.5].forEach((x, i) => {
      add(ball, burlap[(i + variant + 1) % 3], x, 0.6, -0.02, 0.56, 0.4, depth * 0.75, 0, -0.1 * (i - 1));
    });
    // Rain darkens the lower row.
    add(box, 0x6b573c, 0, 0.05, 0, width * 0.98, 0.06, depth * 0.78);
  });
}

function tarp(variant) {
  const cfg = RUNNER_CONFIG.obstacles.high;
  const [width, , depth] = cfg.barGeo;
  const color = tarps[variant];
  const pitch = Math.atan2(0.62, depth * 1.15);
  return mesh(`storm-high-${variant}`, add => {
    for (const x of cfg.postPositionsX) {
      add(post, 0x6b4a32, x, cfg.maxY / 2 + 0.03, 0, 0.13, cfg.maxY + 0.06, 0.13, 0, 0, Math.sign(x) * 0.04);
    }
    add(box, color, 0, cfg.minY + 0.42, 0, width, 0.04, depth * 1.15, pitch);
    add(box, 0x23303a, 0, cfg.minY + 0.42, 0, width + 0.04, 0.02, depth * 1.17, pitch);
    // Water pooling in the hollow of the tarp.
    add(ball, 0x6f8fa6, 0, cfg.minY + 0.46, 0.02, 0.8, 0.05, 0.42, pitch);
    for (const x of [-0.9, -0.3, 0.3, 0.9]) {
      add(post, 0xd6dde2, x, cfg.minY + 0.12, depth * 0.57, 0.04, 0.01, 0.04, Math.PI / 2);
    }
    for (const x of [-0.55, 0.12, 0.66]) add(ball, 0xa9c8dc, x, cfg.minY + 0.08, depth * 0.58, 0.04, 0.09, 0.04);
  });
}

function hayBales(group, variant) {
  const cfg = RUNNER_CONFIG.obstacles.block;
  const [width, height, depth] = cfg.geo;
  const bale = (add, color, x, y, yaw = 0) => {
    add(box, color, x, y, 0, width / 2 - 0.03, height / 2 - 0.04, depth, 0, yaw);
    for (const offset of [-0.28, 0.28]) {
      add(box, 0x8a6a35, x + offset, y, 0, 0.04, height / 2 - 0.02, depth + 0.02, 0, yaw);
    }
    add(lump, 0xe8cd85, x - 0.2, y + height / 4 - 0.02, depth / 2, 0.22, 0.1, 0.08);
  };
  group.add(mesh(`storm-block-${variant}`, add => {
    bale(add, hay[variant], -width / 4, height / 4);
    bale(add, hay[(variant + 1) % 3], width / 4, height / 4, 0.04);
    add(box, 0x8d7240, 0, 0.04, 0, width, 0.08, depth * 1.02);
  }));
  const top = mesh(`storm-block-top-${variant}`, add => {
    bale(add, hay[(variant + 2) % 3], 0, 0, -0.06);
    add(box, 0x2f4a3a, 0, height / 4 - 0.01, 0, width / 2 + 0.06, 0.03, depth + 0.06, 0, -0.06);
    for (const side of [-1, 1]) {
      add(box, 0x2f4a3a, side * (width / 4 + 0.02), 0.08, 0, 0.03, 0.42, depth + 0.06, 0, -0.06, side * 0.05);
    }
  });
  top.position.y = height * 0.75;
  group.userData.topCrate = top;
  group.add(top);
}

export const OBSTACLE_THEMES = ['snow', 'night', 'storm'];

export function buildThemedObstacle(type, theme, variant = 0) {
  const group = new THREE.Group();
  const cfg = RUNNER_CONFIG.obstacles[type];
  if (theme === 'snow') {
    if (type === 'low') group.add(snowDrift(variant));
    else if (type === 'high') group.add(iglooTunnel(variant));
    else snowman(group, variant);
  } else if (theme === 'night') {
    if (type === 'low') mossyLog(group, variant);
    else if (type === 'high') stringLights(group, variant);
    else campfire(group, variant);
  } else {
    if (type === 'low') group.add(sandbags(variant));
    else if (type === 'high') group.add(tarp(variant));
    else hayBales(group, variant);
  }
  group.name = `${theme} ${type} obstacle`;
  const { minY, maxY, hx, hz } = cfg;
  return { mesh: group, hitbox: { minY, maxY, hx, hz } };
}
