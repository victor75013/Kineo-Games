import * as THREE from '../../../core/three.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { bodyGeometry, facets } from './SceneryGeometry.js';
import { createTunnelMermaid } from './TunnelMermaid.js';

const palette = RUNNER_THEME.tunnel;
const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
const finPaint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const oval = new THREE.IcosahedronGeometry(1, 1);
const smoothOval = new THREE.SphereGeometry(1, 12, 8);
const sides = [-1, 1];
const schoolRoutes = [
  { near: 2.7, far: 17.5, upper: 3.65, lower: 1.35, surge: 5.3, speed: 0.40, spread: 1 },
  { near: 4.6, far: 39.5, upper: 4.82, lower: 0.15, surge: 5.9, speed: 0.22, spread: 1.19 },
  { near: 19, far: 54, upper: 5.03, lower: -0.75, surge: 5.6, speed: 0.17, spread: 1.35 }
];

function fin(shape, color) {
  const [root, leading, tip, trailing, heel] = shape;
  const positions = [root, leading, tip, trailing, heel].flat();
  const tint = new THREE.Color(color);
  const colors = [1.24, 0.67, 1.24, 0.67, 1.06].flatMap(shade =>
    [tint.r * shade, tint.g * shade, tint.b * shade]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4]);
  geometry.computeVertexNormals();
  return geometry;
}

export function fishGeometries(back, species) {
  const deep = species === 0;
  const height = deep ? 0.22 : 0.155;
  const body = bodyGeometry([
    [-0.62, 0.006, 0.013], [-0.54, 0.07, 0.09], [-0.36, 0.135, height * 0.86],
    [-0.1, 0.148, height], [0.2, 0.103, height * 0.68], [0.49, 0.042, 0.058],
    [0.62, 0.017, 0.034]
  ], back, species === 0 ? 0xffe6aa : 0xc3eeec, species === 2 ? 18 : 10);
  const dorsal = fin([[0, height * 0.74, -0.28], [0, height + 0.09, -0.12],
    [0, height + 0.06, 0.12], [0, height * 0.9, 0.28], [0, height * 0.54, 0.26]], back);
  const fish = facets(add => {
    add(body, 0xffffff, 0, 0, 0, 1, 1, 1);
    add(dorsal, 0xffffff, 0, 0, 0, 1, 1, 1);
    for (const side of sides) {
      add(oval, 0xddcdb3, side * 0.097, 0.044, -0.466, 0.026, 0.046, 0.044);
      add(oval, 0x18272c, side * 0.113, 0.048, -0.48, 0.019, 0.03, 0.031);
      add(oval, back, side * 0.14, -0.055, 0.005, 0.023, 0.052, 0.16, 0.34, side * -0.52);
    }
  });
  const tail = fin([[0, 0.034, -0.05], [0, 0.12, 0.14], [0, 0.23, 0.35],
    [0, 0.055, 0.29], [0, 0, 0.21]], back);
  const mirrored = tail.clone().scale(-1, -0.85, 1);
  const fork = facets(add => {
    add(tail, 0xffffff, 0, 0, 0, 1, 1, 1);
    add(mirrored, 0xffffff, 0, 0, 0, 1, 1, 1);
  });
  return { fish, fork };
}

export function createTunnelWildlife(radius) {
  const fishTypes = palette.fish.map(fishGeometries);
  const transform = new THREE.Object3D();

  function createSchool(section, side) {
    const species = (section + (side < 0 ? 1 : 0)) % fishTypes.length;
    const route = schoolRoutes[(section + (side > 0 ? 2 : 0)) % schoolRoutes.length];
    const { fish, fork } = fishTypes[species];
    const count = 10;
    const bodies = new THREE.InstancedMesh(fish, finPaint, count);
    const tails = new THREE.InstancedMesh(fork, finPaint, count);
    const group = new THREE.Group();
    group.name = 'School of fish';
    for (const mesh of [bodies, tails]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // r128 culls instance batches against the base geometry, not the school.
      mesh.frustumCulled = false;
      group.add(mesh);
    }

    return {
      group,
      update(time) {
        const orbit = time * route.speed + section * 2.16 + side * 0.82;
        const sine = Math.sin(orbit), cosine = Math.cos(orbit);
        const distance = (1 - cosine) * 0.5;
        const dive = orbit * 2 + section;
        group.position.set(
          side * (radius + THREE.MathUtils.lerp(route.near, route.far, distance)),
          THREE.MathUtils.lerp(route.upper, route.lower, distance) + 0.64 * Math.sin(dive),
          route.surge * sine
        );
        // Face the tangent so the school turns with the current and pitches as it dives.
        const dx = side * (route.far - route.near) * 0.5 * sine;
        const dy = (route.lower - route.upper) * 0.5 * sine + 1.28 * Math.cos(dive);
        const dz = route.surge * cosine;
        group.rotation.set(
          Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0.095 * sine, 'YXZ'
        );
        for (let index = 0; index < count; index++) {
          const phase = time * (8.3 + species * 1.1) + index * 1.54;
          const size = 0.52 + (index * 7 % 10) * 0.042;
          const x = ((index % 4 - 1.5) * 0.78 + 0.12 * Math.sin(phase * 0.28)) * route.spread;
          const y = Math.sin(index * 2.4) * 0.49 + 0.095 * Math.cos(phase * 0.25);
          const z = (Math.floor(index / 4) - 1) * 1.26 + 0.31 * Math.cos(index * 7 + orbit);
          const yaw = 0.11 * Math.sin(phase) + 0.11 * Math.cos(orbit + index);
          transform.position.set(x, y, z);
          transform.rotation.set(0, yaw, Math.sin(phase - 0.4) * 0.09);
          transform.scale.setScalar(size);
          transform.updateMatrix();
          bodies.setMatrixAt(index, transform.matrix);
          transform.position.x += Math.sin(yaw) * size * 0.58;
          transform.position.z += Math.cos(yaw) * size * 0.58;
          transform.rotation.y += 0.53 * Math.sin(phase - 0.8);
          transform.updateMatrix();
          tails.setMatrixAt(index, transform.matrix);
        }
        bodies.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = true;
      }
    };
  }

  return function addWildlife(chunk, section) {
    const schools = sides.map(side => createSchool(section, side));
    const shark = section % 3 === 1 ? createShark(radius, section) : null;
    const mermaid = section % 4 === 2 ? createTunnelMermaid(radius, section) : null;
    const animals = [...schools, shark, mermaid].filter(Boolean);
    chunk.add(...animals.map(animal => animal.group));
    return time => animals.forEach(animal => animal.update(time));
  };
}

function createShark(radius, section) {
  const group = new THREE.Group();
  group.name = 'Shark';
  const { back, belly, eye } = palette.shark;
  const body = bodyGeometry([[-2.15, 0.026, 0.033, -0.12], [-1.96, 0.31, 0.17, -0.08],
    [-1.53, 0.54, 0.33], [-0.94, 0.63, 0.47], [-0.18, 0.59, 0.51],
    [0.72, 0.44, 0.38], [1.32, 0.26, 0.245], [1.76, 0.17, 0.156]], back, belly);
  const dorsal = fin([[0, 0.45, -0.78], [0, 0.86, -0.35], [0, 1.37, 0.42],
    [0, 0.61, 0.34], [0, 0.42, 0.78]], back);
  const flipper = fin([[0.44, -0.17, -0.88], [0.93, -0.29, -0.47], [1.62, -0.53, 0.43],
    [0.86, -0.41, 0.26], [0.37, -0.25, 0.14]], back);
  group.add(new THREE.Mesh(facets(add => {
    add(body, 0xffffff, 0, 0, 0, 1, 1, 1);
    add(dorsal, 0xffffff, 0, 0, 0, 1, 1, 1);
    for (const side of sides) {
      add(flipper, 0xffffff, 0, 0, 0, side, 1, 1);
      add(smoothOval, eye, side * 0.415, 0.075, -1.68, 0.05, 0.067, 0.088);
      add(oval, 0xbfe1d9, side * 0.453, 0.105, -1.705, 0.015, 0.022, 0.025);
      add(oval, 0x40585c, side * 0.37, -0.215, -1.68, 0.018, 0.029, 0.24, side * 0.08);
      for (let i = 0; i < 4; i++) {
        add(oval, 0x334f60, side * (0.564 + 0.01 * i), -0.048, -1.36 + i * 0.125,
          0.014, 0.158 - i * 0.018, 0.023, -0.26, 0, side * 0.28);
      }
    }
  }), finPaint));

  const tail = new THREE.Group();
  tail.position.z = 1.73;
  const peduncle = bodyGeometry([[-0.09, 0.179, 0.171], [0.15, 0.145, 0.14],
    [0.55, 0.103, 0.1], [0.76, 0.051, 0.078]], back, belly);
  tail.add(new THREE.Mesh(peduncle, paint));
  const fluke = new THREE.Group();
  fluke.position.z = 0.57;
  for (const geometry of [
    fin([[0, 0, -0.07], [0, 0.56, 0.22], [0, 1.13, 0.79], [0, 0.58, 0.55], [0, 0, 0.41]], back),
    fin([[0, 0, -0.07], [0, -0.47, 0.16], [0, -0.81, 0.58], [0, -0.42, 0.45], [0, 0, 0.41]], back)
  ]) fluke.add(new THREE.Mesh(geometry, finPaint));
  tail.add(fluke);
  group.add(tail);

  return {
    group,
    update(time) {
      const side = section === 1 ? -1 : 1;
      const orbit = time * 0.28 + section * 0.87;
      const stroke = time * 4.65 + section;
      const sweep = 9.2;
      group.position.set(side * (radius + 13.5 + sweep * Math.cos(orbit)),
        2.8 + Math.sin(orbit * 2) * 0.78, 4.99 * Math.sin(orbit));
      group.rotation.set(0.08 * Math.cos(orbit * 1.8),
        Math.atan2(side * sweep * Math.sin(orbit), -4.99 * Math.cos(orbit)) + 0.04 * Math.sin(stroke),
        side * Math.sin(orbit) * 0.15);
      tail.rotation.y = 0.28 * Math.sin(stroke - 0.6);
      fluke.rotation.y = 0.46 * Math.sin(stroke - 1.4);
    }
  };
}
