import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG, ruinedSector } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { batch, tint } from './ArchGeometry.js';
import { SceneryGroup } from './SceneryGroup.js';
import { addFracture, facets } from './SceneryGeometry.js';
import { createCarWreck, createRoadBarrier, createRuinedCity } from './RuinedCity.js';
import { createRuinedForest } from './RuinedForest.js';
import { buildRuinedObstacle } from './RuinedObstacleMesh.js';
import { createRuinedReaper } from './RuinedReaper.js';

const palette = RUNNER_THEME.ruins;
const masonry = new THREE.BoxGeometry(1, 1, 1);
const fragment = new THREE.DodecahedronGeometry(0.5, 0);
const branch = new THREE.CylinderGeometry(0.23, 0.5, 1, 7);
const oval = new THREE.IcosahedronGeometry(1, 1);
const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
const roadPaint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const up = new THREE.Vector3(0, 1, 0);
const sidewalkBodies = new Map([
  [0, [[-1, -2.7, 'tapir']]],
  [2, [[1, 2.9, 'villager'], [-1, -2.9, 'tapir']]],
  [4, [[1, 3.2, 'tapir']]],
  [9, [[-1, -2.9, 'villager']]],
  [11, [[-1, 3.1, 'tapir'], [1, -3.1, 'villager']]],
  [13, [[1, 1.7, 'villager']]]
]);

function sequence(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function mesh(build) {
  const object = new THREE.Mesh(facets(build), paint);
  object.castShadow = object.receiveShadow = true;
  return object;
}

function beam(add, geometry, color, start, end, width, depth = width) {
  const direction = new THREE.Vector3(...end).sub(new THREE.Vector3(...start));
  const length = direction.length();
  const rotation = new THREE.Euler().setFromQuaternion(
    new THREE.Quaternion().setFromUnitVectors(up, direction.divideScalar(length))
  );
  const center = start.map((value, index) => (value + end[index]) / 2);
  add(geometry, color, ...center, width, length, depth, rotation.x, rotation.y, rotation.z);
}

function addScatter(add, random, x, z, count, spread) {
  for (let index = 0; index < count; index++) {
    const size = 0.16 + random() ** 2 * 0.56;
    add(fragment, palette.stone[index % palette.stone.length],
      x + (random() - 0.5) * spread, -0.08 + size * 0.22, z + (random() - 0.5) * spread,
      size * 1.42, size * 0.71, size, random() * 0.6, random() * Math.PI);
  }
}

function createFallenVillager(index) {
  const cloth = palette.cloth[index % palette.cloth.length];
  return mesh(add => {
    add(oval, cloth, 0, 0.11, 0, 0.27, 0.19, 0.38, 0, 0.14);
    add(oval, palette.skin, -0.06, 0.09, -0.43, 0.135, 0.13, 0.155);
    add(oval, palette.timber[1], -0.07, 0.13, -0.49, 0.142, 0.10, 0.119);
    for (const side of [-1, 1]) {
      const elbow = [side * 0.39, 0.05, side < 0 ? -0.08 : 0.11];
      const hand = [side * 0.51, 0.015, side < 0 ? -0.39 : 0.24];
      beam(add, branch, cloth, [side * 0.19, 0.15, -0.21], elbow, 0.16);
      beam(add, branch, cloth, elbow, hand, 0.14);
      add(oval, palette.skin, ...hand, 0.076, 0.065, 0.088);
      const knee = [side * 0.17, 0.08, side > 0 ? 0.49 : 0.58];
      const boot = [side * 0.28, 0.02, side > 0 ? 0.77 : 0.91];
      beam(add, branch, palette.cloth[1], [side * 0.12, 0.11, 0.19], knee, 0.24);
      beam(add, branch, palette.cloth[1], knee, boot, 0.16);
      add(oval, palette.timber[0], ...boot, 0.094, 0.074, 0.154);
    }
  });
}

function createFallenTapir() {
  const [coat, saddle] = palette.animal;
  return mesh(add => {
    add(oval, coat, -0.19, 0.29, 0, 0.81, 0.36, 0.43);
    add(oval, saddle, 0.01, 0.30, 0, 0.43, 0.36, 0.44);
    add(oval, coat, 0.56, 0.17, 0.08, 0.32, 0.24, 0.27);
    add(oval, coat, 0.79, 0.09, 0.23, 0.24, 0.14, 0.14, 0, -0.35);
    add(oval, saddle, 0.53, 0.37, -0.06, 0.08, 0.14, 0.075, 0.59);
    for (const x of [-0.62, 0.36]) {
      beam(add, branch, coat, [x, 0.23, 0.21], [x - 0.14, 0.12, 0.71], 0.23);
      beam(add, branch, coat, [x, 0.13, 0.14], [x + 0.09, 0.06, 0.53], 0.18);
    }
  });
}

function createBonePyramid(index) {
  const boneColors = [0xcbb994, 0xb6a17e, 0xdacfaf];
  const socketColor = 0x383128;
  const random = sequence(532 + index * 149);
  const pyramid = mesh(add => {
    function femur(start, end) {
      const color = boneColors[Math.floor(random() * boneColors.length)];
      beam(add, branch, color, start, end, 0.11);
      const dx = end[0] - start[0];
      const dz = end[2] - start[2];
      const length = Math.hypot(dx, dz);
      for (const [x, y, z] of [start, end]) {
        for (const side of [-1, 1]) {
          add(fragment, color, x + side * dz / length * 0.044, y,
            z - side * dx / length * 0.044, 0.15, 0.14, 0.15);
        }
      }
    }

    function skull(x, y, z, yaw) {
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      function part(shape, color, dx, dy, dz, w, h, d) {
        add(shape, color, x + dx * cos + dz * sin, y + dy,
          z - dx * sin + dz * cos, w, h, d, 0, yaw);
      }
      part(oval, boneColors[2], 0, 0.06, -0.035, 0.155, 0.172, 0.17);
      part(oval, boneColors[0], 0, -0.055, 0.071, 0.128, 0.115, 0.104);
      part(masonry, socketColor, 0, -0.123, 0.119, 0.158, 0.036, 0.016);
      part(oval, socketColor, 0, -0.048, 0.169, 0.025, 0.037, 0.014);
      for (const side of [-1, 1]) {
        part(oval, socketColor, side * 0.071, 0.021, 0.132, 0.045, 0.051, 0.027);
      }
    }

    for (let tier = 0; tier < 5; tier++) {
      const half = 1.08 - tier * 0.19;
      const y = 0.13 + tier * 0.21;
      const pieces = Math.ceil(half * 2 / 0.78);
      for (const side of [-1, 1]) {
        for (let piece = 0; piece < pieces; piece++) {
          const start = -half + piece * 2 * half / pieces;
          const end = -half + (piece + 1) * 2 * half / pieces;
          femur([start, y, side * half], [end, y + (random() - 0.5) * 0.12, side * (half - 0.07)]);
          femur([side * half, y + 0.09, start], [side * (half - 0.07), y + 0.04, end]);
        }
      }
      femur([-half, y + 0.04, -half], [half, y + 0.12, half]);
    }
    skull(0, 1.23, 0, -0.35);
    skull(-0.74, 0.20, 1.04, -0.55);
    skull(0.61, 0.18, 1.16, 0.53);
    skull(-1.09, 0.22, -0.47, -Math.PI / 2);
  });
  pyramid.name = 'Pyramid of human bones';
  return pyramid;
}

function createCrackedRoad(index, width, length, forestEdge) {
  const surface = batch();
  const crack = tint(palette.track.crack);
  const edge = tint(palette.track.crackEdge);
  const place = (x, z) => [x, 0.014, z];
  const random = sequence(63 + index * 821);
  const start = -length / 2 + (forestEdge < 0 ? 3.2 : 0);
  const end = length / 2 - (forestEdge > 0 ? 3.2 : 0);
  for (let count = 0; count < 5; count++) {
    const side = count % 2 ? 1 : -1;
    let x = side * (width / 2 - 0.12 - random() * 0.72);
    let z = THREE.MathUtils.lerp(start + 0.62, end - 0.62, (count + random()) / 5);
    const path = [[x, z]];
    for (let step = 1; step <= 7; step++) {
      x -= side * (0.22 + random() * 0.34);
      z = THREE.MathUtils.clamp(z + (random() - 0.5) * 0.78, start + 0.22, end - 0.22);
      path.push([x, z]);
    }
    addFracture(surface, path, 0.038 + random() * 0.028, crack, edge, place);
    const [forkX, forkZ] = path[2];
    const reach = forkZ > (start + end) / 2 ? -1 : 1;
    addFracture(surface, [path[2], [forkX - side * 0.27, forkZ + reach * 0.41],
      [forkX - side * 0.76, forkZ + reach * 0.69]], 0.024, crack, edge, place);
  }
  const overlay = surface.mesh();
  overlay.material.dispose();
  overlay.material = roadPaint;
  overlay.castShadow = false;
  return overlay;
}

function addSuspendedVillager(add, x, anchorY, z, index) {
  const cloth = palette.cloth[index % palette.cloth.length];
  const boots = palette.timber[0];
  const rope = palette.timber[1];
  const lean = index % 2 === 0 ? 1 : -1;
  const neckY = anchorY - 0.62 - (index % 3) * 0.17;
  const at = (dx, dy, dz = 0) => [x + dx, neckY + dy, z + dz];

  beam(add, branch, rope, [x, anchorY, z], at(0, 0), 0.052);
  add(oval, palette.skin, ...at(lean * 0.065, 0.04, 0.045), 0.125, 0.16, 0.12, 0.21, 0, lean * 0.27);
  add(oval, boots, ...at(lean * 0.08, 0.125, 0.025), 0.129, 0.09, 0.126, 0.21, 0, lean * 0.27);
  add(oval, cloth, ...at(0, -0.36), 0.25, 0.36, 0.15);
  for (const side of [-1, 1]) {
    const elbow = at(side * 0.29, -0.43, 0.035);
    const hand = at(side * 0.26, -0.67, 0.09);
    beam(add, branch, cloth, at(side * 0.19, -0.17), elbow, 0.17);
    beam(add, branch, cloth, elbow, hand, 0.14);
    add(oval, palette.skin, ...hand, 0.06, 0.084, 0.055);

    const knee = at(side * 0.12, -0.99, side * lean * 0.07);
    const foot = at(side * 0.16, -1.32 + side * lean * 0.05, 0.045);
    beam(add, branch, palette.cloth[1], at(side * 0.10, -0.58), knee, 0.21);
    beam(add, branch, palette.cloth[1], knee, foot, 0.17);
    add(oval, boots, ...foot, 0.09, 0.088, 0.13);
  }
}

export function createRuinedArch(trackWidth, index, collapsed = false) {
  const half = trackWidth / 2;
  const random = sequence(792 + index * 461);
  const brokenSide = index % 2 === 0 ? 1 : -1;
  const { concrete, steel } = palette.city;
  return mesh(add => {
    for (const side of [-1, 1]) {
      const x = side * (half + 0.92);
      const pier = collapsed && side === brokenSide ? 1.64 : 4.12;
      add(masonry, concrete[2], x, 0.20, 0, 1.46, 0.38, 1.83);
      add(masonry, concrete[0], x, pier / 2, 0, 1.05, pier, 1.42, 0, 0, side * 0.045);
      if (collapsed) {
        add(fragment, concrete[1], x - side * 0.24, pier - 0.08, 0.06, 1.10, 0.56, 1.31, 0.18, 0.2);
        for (const z of [-0.38, 0.44]) {
          beam(add, branch, steel, [x, pier - 0.46, z], [x - side * 0.44, pier + 0.60, z + 0.12], 0.087);
        }
        if (side !== brokenSide) {
          const anchorX = x - side * 1.02;
          beam(add, branch, steel, [x - side * 0.44, pier + 0.60, 0.56],
            [anchorX - side * 0.08, pier + 0.46, 0.62], 0.087);
          addSuspendedVillager(add, anchorX, pier + 0.47, 0.61, index);
        }
      } else {
        const slab = side === brokenSide ? 1.75 : 3.35;
        const inner = x - side * slab;
        add(masonry, concrete[2], x - side * slab * 0.39, pier + 0.14, 0.07,
          slab * 1.23, 0.49, 2.06, 0.065, 0, side * 0.05);
        add(fragment, concrete[0], inner, pier + 0.07, 0.13, 0.97, 0.56, 1.89, 0.26, 0.18);
        for (const z of [-0.64, -0.02, 0.59]) {
          beam(add, branch, steel, [inner + side * 0.51, pier + 0.19, z],
            [inner - side * 0.51, pier - 0.14, z + (random() - 0.5) * 0.41], 0.072);
        }
        addSuspendedVillager(add, inner + side * 0.27, pier - 0.15, 0.40, index + (side + 1) / 2);
      }
      addScatter(add, random, side * (half + 0.84), 0.92, 12, 1.8);
    }
  });
}

export function createRuinedSection(index, archIndex, landmark, hadRiver) {
  const { trackWidth, segmentLength, lanes, archDebris, cityBarrier } = RUNNER_CONFIG;
  const half = trackWidth / 2;
  const random = sequence(83 + index * 131);
  const group = new SceneryGroup();
  group.name = 'Ruined landscape';
  const obstacles = [];
  const addReaper = phase => {
    const reaper = createRuinedReaper(phase);
    group.add(reaper.group);
    obstacles.push({ type: 'reaper', mesh: reaper.group, reaper, hx: 0.39, hz: 0.32, minY: 0, maxY: 2.15 });
    return reaper;
  };
  const wooded = ruinedSector(index) === 'forest';
  const hasReaperCrossing = !wooded && (index === 4 || index === 9);
  const { firstSection, lastSection } = RUNNER_CONFIG.ruinedForest;
  const forestEdge = index === firstSection - 1 ? -1 : index === lastSection + 1 ? 1 : 0;
  const site = wooded ? createRuinedForest(index, half, segmentLength, random)
    : createRuinedCity(index, half, segmentLength, random, hasReaperCrossing, forestEdge);
  group.add(site.group);
  if (wooded && (index === firstSection || index === lastSection)) {
    const patrols = [-1, 1].map(side => {
      const reaper = addReaper(side > 0 ? 0.53 : 0.12);
      return { side, reaper };
    });
    const updateScenery = time => {
      for (const { side, reaper } of patrols) {
        const angle = time * 0.54 + side * 0.65 + (index - firstSection);
        const x = side * (half + 2.8 + 0.78 * Math.cos(angle));
        const z = Math.sin(angle) * 2.9;
        reaper.group.position.set(x, site.groundHeight(x, z), z);
        reaper.group.rotation.y = Math.atan2(-side * 0.78 * Math.sin(angle), 2.9 * Math.cos(angle));
        reaper.update(time);
      }
    };
    updateScenery(0);
    group.userData.updateScenery = updateScenery;
  }
  if (hasReaperCrossing) {
    const reaper = addReaper(0);
    const alley = half + 4.2;
    const inside = half + 7.5;
    const path = new THREE.CatmullRomCurve3([
      [-inside, 3.2], [-inside, 1.65], [-alley, 0.60], [0, 0.57], [alley, 0.60],
      [inside, 1.65], [inside, 3.2], [inside + 0.82, 2.45], [inside + 0.72, 0.05],
      [alley, -0.75], [0, -0.70], [-alley, -0.75], [-inside - 0.72, 0.05], [-inside - 0.82, 2.45]
    ].map(([x, z]) => new THREE.Vector3(x, 0, z)), true);
    const position = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const duration = path.getLength() / 1.65;
    const updateScenery = time => {
      const progress = (time / duration + (index === 4 ? 0.19 : 0.67)) % 1;
      const { x, z } = path.getPointAt(progress, position);
      const distanceFromRoad = Math.abs(x) - half;
      const sidewalk = THREE.MathUtils.smoothstep(distanceFromRoad, -0.25, 0.2)
        * (1 - THREE.MathUtils.smoothstep(distanceFromRoad, 1.3, 1.85));
      const ground = -0.1 * THREE.MathUtils.smoothstep(distanceFromRoad, 1.3, 1.85);
      reaper.group.position.set(x, ground + sidewalk * 0.085, z);
      path.getTangentAt(progress, tangent);
      reaper.group.rotation.y = Math.atan2(tangent.x, tangent.z);
      reaper.update(time);
    };
    updateScenery(0);
    group.userData.updateScenery = updateScenery;
  }
  if (!wooded) group.add(createCrackedRoad(index, trackWidth, segmentLength, forestEdge));
  if (index === firstSection) {
    const pyramid = createBonePyramid(index);
    const x = -half - 5.5;
    const z = 2.25;
    pyramid.position.set(x, site.groundHeight(x, z), z);
    pyramid.rotation.y = -0.48;
    group.add(pyramid);
    group.add(mesh(add => {
      for (let piece = 0; piece < 6; piece++) {
        const x = half + 5.7 + piece * 0.68;
        const z = 2.25 + piece * 0.23;
        const height = 0.42 + Math.sin(piece * 1.6) ** 2 * 0.78;
        const ground = site.groundHeight(x, z);
        add(masonry, palette.city.brick[piece % 4], x, ground + height / 2, z,
          0.64, height, 0.43, 0.09, -0.3, (piece % 3 - 1) * 0.14);
        add(fragment, palette.stone[piece % palette.stone.length], x + 0.15, ground + 0.11, z - 0.43,
          0.38, 0.27, 0.39, 0.31, piece);
      }
    }));
  }
  group.add(mesh(add => {
    for (const side of [-1, 1]) {
      const x = side * (half + 0.65);
      addScatter(add, random, x, (random() - 0.5) * 6, 13, 1.12);
    }
  }));

  if (landmark) {
    const fallen = landmark.kind === 'tapirs' ? createFallenTapir() : createFallenVillager(index);
    fallen.position.set(landmark.side * (half + 1.12), -0.05, 2.2);
    fallen.rotation.y = landmark.side * (0.72 + random() * 0.7);
    group.add(fallen);
  }

  if (!wooded) {
    for (const [side, z, kind] of sidewalkBodies.get(index) ?? []) {
      const animal = kind === 'tapir';
      const fallen = animal ? createFallenTapir() : createFallenVillager(index + Number(side > 0));
      fallen.name = animal ? 'Fallen tapir' : 'Fallen villager';
      fallen.position.set(side * (half + 0.79), 0.063, z);
      fallen.rotation.y = side * (animal ? Math.PI / 2 - 0.17 : 0.18);
      fallen.scale.setScalar(0.78 + (index % 4) * 0.06);
      group.add(fallen);
    }
  }

  const addObstacle = (obstacle, type, bounds, lane, z = 0) => {
    obstacle.position.set(lane, 0, z);
    group.add(obstacle);
    obstacles.push({ type, mesh: obstacle, ...bounds });
  };
  if (wooded) {
    let type;
    let lane;
    if (archIndex % 2 === 1 || hadRiver) {
      type = 'low';
      lane = hadRiver ? lanes[index % lanes.length] : lanes[1];
    } else if (index % 4 === 3) {
      type = 'high';
      lane = lanes[1];
    } else if (index === RUNNER_CONFIG.ruinedForest.lastSection - 1) {
      type = 'block';
      lane = lanes[0];
    }
    if (type) {
      const { mesh: obstacle, hitbox } = buildRuinedObstacle(type, 'forest', index % 3);
      // The heavy stump stays anchored to the terrain when the runner collides with it.
      addObstacle(obstacle, type, hitbox, lane, -0.45);
    }
    return { group, obstacles, fires: site.fires };
  }
  const carSection = index % 4 === 3 || index === RUNNER_CONFIG.ruinedForest.lastSection + 2;
  if (carSection && archIndex % 2 !== 1) {
    const { mesh: obstacle, hitbox } = createCarWreck(index);
    addObstacle(obstacle, 'block', hitbox, lanes[Math.floor(index / 4) % lanes.length], -0.8);
  }
  if (hadRiver) {
    addObstacle(createRoadBarrier(), 'low', cityBarrier, lanes[index % lanes.length], -0.45);
  }
  if (archIndex < 0) return { group, obstacles, fires: site.fires };
  const collapsed = archIndex % 2 === 1;
  group.add(createRuinedArch(trackWidth, archIndex, collapsed));
  if (!collapsed || hadRiver) return { group, obstacles, fires: site.fires };

  const { hx, hz, maxY } = archDebris;
  const rubble = mesh(add => {
    add(masonry, palette.stone[3], 0.04, maxY * 0.43, 0.04,
      hx * 1.48, maxY * 0.66, hz * 1.13, -0.12, 0.16, 0.17);
    add(fragment, palette.stone[0], -hx * 0.56, maxY * 0.35, hz * 0.28,
      hx * 0.87, maxY * 0.72, hz * 1.12, 0.29, 0.36, -0.46);
    add(fragment, palette.stone[4], hx * 0.56, maxY * 0.23, -hz * 0.33,
      hx * 0.82, maxY * 0.62, hz * 1.06, -0.3, -0.21, 0.43);
  });
  rubble.name = 'Collapsed arch debris';
  addObstacle(rubble, 'low', archDebris, archIndex === 1 ? lanes[1] : lanes[lanes.length - 1]);
  return { group, obstacles, fires: site.fires };
}
