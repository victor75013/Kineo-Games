import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { facets } from './SceneryGeometry.js';
import { ruinedSoilMaterial } from './RuinedSoil.js';

const palette = RUNNER_THEME.ruins.forest;
const { ruinedForest } = RUNNER_CONFIG;
const stone = new THREE.DodecahedronGeometry(0.5, 0);
const trunk = new THREE.CylinderGeometry(0.11, 0.53, 1, 14, 8);
const branch = new THREE.CylinderGeometry(0.12, 0.5, 1, 7);
const foliage = new THREE.IcosahedronGeometry(0.5, 1);
const up = new THREE.Vector3(0, 1, 0);

const barkPoints = trunk.attributes.position;
const barkTints = [];
for (let index = 0; index < barkPoints.count; index++) {
  const y = barkPoints.getY(index) + 0.5;
  const angle = Math.atan2(barkPoints.getZ(index), barkPoints.getX(index));
  const grooves = Math.cos(angle * 5 + y * 2.4) * 0.12 + Math.cos(angle * 9 - y * 3) * 0.06;
  const radius = 1 + grooves + (0.18 + 0.18 * Math.cos(angle * 4)) * (1 - y) ** 3;
  barkPoints.setX(index, barkPoints.getX(index) * radius + 0.13 * Math.sin(y * Math.PI));
  barkPoints.setZ(index, barkPoints.getZ(index) * radius + 0.06 * Math.sin(y * Math.PI * 2));
  const tone = 0.80 + grooves * 1.15 + 0.10 * Math.sin(y * 19 + angle * 3);
  barkTints.push(tone, tone * 0.92, tone * 0.86);
}
trunk.setAttribute('color', new THREE.Float32BufferAttribute(barkTints, 3));
trunk.computeVertexNormals();

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
material.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec3 ashPosition;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nashPosition = position;'
  );
  shader.fragmentShader = 'varying vec3 ashPosition;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    vec2 p = ashPosition.xz;
    float soot = sin(p.x * 3.2 + sin(p.y * 2.8) + ashPosition.y * 4.3)
      * cos(p.y * 4.5 - p.x * 2.14);
    float fissure = sin(p.x * 23.0 + p.y * 18.0 + sin(ashPosition.y * 7.0) * 1.1);
    float ridges = smoothstep(0.62, 0.97, fissure) * (1.0 - smoothstep(18.0, 40.0, 1.0 / gl_FragCoord.w));
    diffuseColor.rgb *= 0.94 + soot * 0.14 - ridges * 0.21;
  `);
};

function stem(add, form, color, start, end, thickness) {
  const axis = new THREE.Vector3(...end).sub(new THREE.Vector3(...start));
  const length = axis.length();
  const rotation = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()));
  const center = start.map((value, i) => (value + end[i]) * 0.5);
  add(form, color, ...center, thickness, length, thickness, rotation.x, rotation.y, rotation.z);
}

function addTree(add, x, y, z, height, index, random, groundHeight, halfTrack) {
  const lean = (random() - 0.5) * 1.28;
  const dark = palette.bark[index % palette.bark.length];
  const outcome = index % 8;
  const snapped = outcome === 2 || outcome === 6;
  const pine = outcome % 2 === 0;
  const tip = [x + lean, y + height * (snapped ? 0.29 : 1), z + lean * 0.43];
  const trunkWidth = 0.74 + height * 0.038 + random() * 0.30;
  stem(add, trunk, dark, [x, y - 0.13, z], tip, trunkWidth);
  const orientation = random() * Math.PI * 2;
  for (let root = 0; root < 5; root++) {
    const angle = orientation + root * 2.3999;
    const radius = trunkWidth * (0.65 + random() * 0.95);
    const rootX = x + Math.cos(angle) * radius;
    const rootZ = z + Math.sin(angle) * radius;
    const bendX = (x + rootX) * 0.5;
    const bendZ = (z + rootZ) * 0.5;
    const bend = [bendX, groundHeight(bendX, bendZ) + 0.06, bendZ];
    stem(add, branch, dark, [x, y + trunkWidth * 0.36, z], bend, trunkWidth * 0.40);
    stem(add, branch, palette.bark[1], bend, [rootX, groundHeight(rootX, rootZ) - 0.03, rootZ], trunkWidth * 0.19);
  }
  if (snapped) {
    add(stone, palette.split, ...tip, 0.27, 0.35, 0.32, 0.25, 0, lean);
    const root = [x + Math.sign(x) * 0.66, y + 0.33, z - 0.42];
    const fallen = [x + Math.sign(x) * (1.1 + height * 0.48), y + 0.19, z + lean * 1.78];
    stem(add, trunk, dark, root, fallen, 0.93);
    add(stone, palette.split, ...root, 0.46, 0.31, 0.43, 0.08, lean);
    return;
  }
  for (let bough = 0; bough < 7; bough++) {
    const level = 0.33 + bough * 0.084 + random() * 0.035;
    const angle = orientation + bough * 2.3999;
    const radius = Math.min(Math.abs(x) - halfTrack - 0.5, height * (1 - level) * (0.32 + random() * 0.22));
    const fork = [x + lean * level, y + height * level, z + lean * level * 0.43];
    const bend = [fork[0] + Math.cos(angle) * radius * 0.62,
      fork[1] + radius * (pine ? -0.18 : 0.29), fork[2] + Math.sin(angle) * radius * 0.62];
    stem(add, branch, dark, fork, bend, trunkWidth * (0.30 - level * 0.15));
    for (const spread of [-0.39, 0.58]) {
      const twigAngle = angle + spread;
      const reach = radius * (0.22 + random() * 0.25);
      const end = [bend[0] + Math.cos(twigAngle) * reach,
        bend[1] + reach * (pine ? 0.4 : 0.9), bend[2] + Math.sin(twigAngle) * reach];
      stem(add, branch, palette.bark[1], bend, end, trunkWidth * 0.11);
      if (pine && outcome !== 4 && (bough + index + Number(spread > 0)) % 3 !== 0) {
        add(foliage, palette.needles[(bough + index) % 3], ...end,
          radius * 0.78, radius * 0.24, radius * 0.56, 0.16, twigAngle, spread * 0.31);
      }
    }
  }
}

export function createRuinedForest(index, halfTrack, length, random) {
  const clearing = index === ruinedForest.firstSection || index === ruinedForest.lastSection;
  const fires = [];
  const groundHeight = (x, z) => {
    const bank = THREE.MathUtils.smoothstep(Math.abs(x), halfTrack - 0.55, halfTrack + 1.1);
    const shoulder = Math.max(0, Math.abs(x) - halfTrack - 1.1);
    const edge = THREE.MathUtils.smoothstep(length * 0.5 - Math.abs(z), 0, 1.8);
    const ridge = 0.7 + 0.34 * Math.sin(x * 0.37 + index * 1.74) + 0.24 * Math.cos(z * 0.75 - x * 0.22);
    return -0.087 * bank + edge * Math.min(1.8, shoulder * 0.118) * ridge;
  };
  const span = 100;
  const ground = new THREE.PlaneGeometry(span, length, 160, 12).rotateX(-Math.PI / 2);
  const groundPoints = ground.attributes.position;
  for (let i = 0; i < groundPoints.count; i++) {
    const x = groundPoints.getX(i), z = groundPoints.getZ(i);
    groundPoints.setY(i, groundHeight(x, z));
  }
  ground.computeVertexNormals();
  const terrain = new THREE.Mesh(ground, ruinedSoilMaterial);
  terrain.receiveShadow = true;
  const vegetation = facets(add => {
    for (const side of [-1, 1]) {
      for (let root = 0; root < 15; root++) {
        const x = side * (halfTrack + 0.65 + random() * 5.3);
        const z = (random() - 0.5) * (length - 0.5);
        const size = 0.11 + random() ** 2 * 0.73;
        add(stone, palette.ash[root % 3], x, groundHeight(x, z) + size * 0.18, z,
          size * 1.35, size * 0.71, size, random() * 0.43, random() * Math.PI);
      }
      const count = clearing ? 5 : 10;
      for (let tree = 0; tree < count; tree++) {
        const x = side * (halfTrack + (clearing ? 8.6 : 3.35) + tree * (clearing ? 6.8 : 3.52) + random() * 3.18);
        const z = (random() - 0.5) * (length - 1.1);
        const y = groundHeight(x, z);
        const height = 3.2 + random() * (clearing ? 4.9 : 8.6);
        addTree(add, x, y, z, height, (tree + index * 3 + (side < 0 ? 2 : 0)) % 8, random, groundHeight, halfTrack);
        if (tree % 3 === (index + (side > 0 ? 1 : 0)) % 3) {
          const fireX = x - side * 0.32;
          const fireZ = z + 0.36;
          const flameHeight = Math.min(3.2, 1.25 + height * 0.18);
          fires.push({ x: fireX, y: groundHeight(fireX, fireZ), z: fireZ,
            width: 1.7 + flameHeight * 0.72, height: flameHeight * 2.8, flameHeight });
        }
      }
    }
  });
  const trees = new THREE.Mesh(vegetation, material);
  trees.castShadow = trees.receiveShadow = true;
  const group = new THREE.Group();
  group.name = clearing ? 'Burning forest clearing' : 'Burning forest';
  group.add(terrain, trees);
  return { group, fires, groundHeight };
}
