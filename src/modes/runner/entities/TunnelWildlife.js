import * as THREE from '../../../core/three.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { bodyGeometry, facets } from './SceneryGeometry.js';
import { createTunnelMermaid } from './TunnelMermaid.js';

const palette = RUNNER_THEME.tunnel;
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

function fishGeometries(back, species) {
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
    const shark = [2, 4, 7].includes(section) ? createShark(radius, section) : null;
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
  const body = bodyGeometry([[-2.15, 0, 0, -0.10], [-2.10, 0.21, 0.109, -0.09], [-1.96, 0.31, 0.17, -0.08],
    [-1.53, 0.54, 0.33], [-0.94, 0.63, 0.47], [-0.18, 0.59, 0.51],
    [0.24, 0.54, 0.47], [0.72, 0.44, 0.38], [1.32, 0.26, 0.245], [1.76, 0.17, 0.156]], back, belly, 8.5);
  const dorsal = fin([[0, 0.45, -0.78], [0, 0.86, -0.35], [0, 1.37, 0.42],
    [0, 0.61, 0.34], [0, 0.42, 0.78]], back);
  const flipper = fin([[0.44, -0.17, -0.88], [0.93, -0.29, -0.47], [1.62, -0.53, 0.43],
    [0.86, -0.41, 0.26], [0.37, -0.25, 0.14]], back);
  const peduncle = bodyGeometry([[-0.09, 0.179, 0.171], [0.15, 0.145, 0.14],
    [0.55, 0.103, 0.1], [0.76, 0.051, 0.078]], back, belly);
  const lobes = [
    fin([[0, 0, -0.07], [0, 0.56, 0.22], [0, 1.13, 0.79], [0, 0.58, 0.55], [0, 0, 0.41]], back),
    fin([[0, 0, -0.07], [0, -0.47, 0.16], [0, -0.81, 0.58], [0, -0.42, 0.45], [0, 0, 0.41]], back)
  ];
  // Bend the whole silhouette along one travelling wave, including the fins.
  const phase = { value: section };
  const skin = new THREE.MeshPhongMaterial({
    vertexColors: true, side: THREE.DoubleSide, specular: 0x416b72, shininess: 28
  });
  skin.customProgramCacheKey = () => 'reef-shark';
  skin.onBeforeCompile = shader => {
    shader.uniforms.stroke = phase;
    shader.vertexShader = `
      uniform float stroke;
      float spine(float z) {
        float t = clamp((z + 2.15) / 5.24, 0., 1.);
        return (.026 + .58 * t*t*t) * sin(stroke - 1.18*z);
      }
    ` + shader.vertexShader.replace('#include <beginnormal_vertex>', `
      #include <beginnormal_vertex>
      objectNormal.z -= objectNormal.x * (spine(position.z+.01)-spine(position.z-.01))*50.;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      transformed.x += spine(position.z);
      transformed.y += .065 * sin(stroke*.5) * smoothstep(.55,1.6,abs(position.x));
    `);
  };
  const model = facets(add => {
    add(peduncle, 0xffffff, 0, 0, 1.73, 1, 1, 1);
    for (const lobe of lobes) add(lobe, 0xffffff, 0, 0, 2.30, 1, 1, 1);
    add(body, 0xffffff, 0, 0, 0, 1, 1, 1);
    add(dorsal, 0xffffff, 0, 0, 0, 1, 1, 1);
    for (const side of sides) {
      add(flipper, 0xffffff, 0, 0, 0, side, 1, 1);
      add(smoothOval, 0x73cabe, side * 0.417, 0.075, -1.68, 0.067, 0.106, 0.131, 0, -side*.4);
      add(smoothOval, eye, side * 0.435, 0.075, -1.69, 0.063, 0.089, 0.109, 0, -side*.4);
      add(oval, 0xfff8d9, side * 0.477, 0.108, -1.732, 0.022, 0.026, 0.028);
      add(oval, 0x40585c, side * 0.37, -0.215, -1.68, 0.018, 0.029, 0.24, side * 0.08);
      for (let i = 0; i < 4; i++) {
        add(oval, 0x334f60, side * (0.564 + 0.01 * i), -0.048, -1.36 + i * 0.125,
          0.014, 0.158 - i * 0.018, 0.023, -0.26, 0, side * 0.28);
      }
    }
  });
  model.computeBoundingSphere();
  model.boundingSphere.radius += .62;
  group.add(new THREE.Mesh(model, skin));

  return {
    group,
    update(time) {
      const side = section === 4 ? 1 : -1;
      const orbit = time * 0.43 + (section === 2 ? 2.74 : section * 0.87);
      const stroke = time * 4.65 + section;
      const sweep = 4.1;
      group.position.set(side * (radius + 6.45 + sweep * Math.cos(orbit)),
        3.02 + Math.sin(orbit * 2) * 0.46, -4.99 * Math.sin(orbit));
      group.rotation.set(0.08 * Math.cos(orbit * 1.8),
        Math.atan2(side * sweep * Math.sin(orbit), 4.99 * Math.cos(orbit)) + 0.04 * Math.sin(stroke),
        side * Math.sin(orbit) * 0.15);
      phase.value = stroke;
    }
  };
}
