import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { facets } from './SceneryGeometry.js';
import { addBurntShops, addRuinedWorkshop } from './RuinedArchitecture.js';
import { ruinedSoilColor, ruinedSoilShader } from './RuinedSoil.js';

const palette = RUNNER_THEME.ruins.city;
const block = new THREE.BoxGeometry(1, 1, 1);
const chunk = new THREE.DodecahedronGeometry(0.5, 0);
const wheel = new THREE.CylinderGeometry(0.32, 0.32, 0.19, 12).rotateZ(Math.PI / 2);
const glassShard = new THREE.BufferGeometry();
glassShard.setAttribute('position', new THREE.Float32BufferAttribute([
  -0.5, -0.5, 0, 0.5, -0.5, 0, -0.26, 0.50, 0
], 3));
glassShard.computeVertexNormals();
const cityMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
const buildingMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
const roadMaterials = new Map([-1, 0, 1].map(edge => {
  const material = new THREE.MeshLambertMaterial({ color: palette.asphalt });
  material.customProgramCacheKey = () => `ruined-road-${edge}`;
  material.onBeforeCompile = shader => compileRoad(shader, edge);
  return [edge, material];
}));

function compileRoad(shader, edge) {
  if (edge) shader.uniforms.ruinedSoilColor = { value: ruinedSoilColor };
  shader.vertexShader = 'varying vec3 asphaltPosition;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nasphaltPosition = position;'
  );
  shader.fragmentShader = (edge ? ruinedSoilShader + 'uniform vec3 ruinedSoilColor;\n' : '') + `
    varying vec3 asphaltPosition;
    float asphaltHash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float asphaltNoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(asphaltHash(i), asphaltHash(i + vec2(1.0, 0.0)), f.x),
                 mix(asphaltHash(i + vec2(0.0, 1.0)), asphaltHash(i + 1.0), f.x), f.y);
    }
  ` + shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    float weathering = asphaltNoise(asphaltPosition.xz * 0.38);
    float aggregate = asphaltNoise(asphaltPosition.xz * 6.2);
    float grain = asphaltNoise(asphaltPosition.xz * 19.0);
    diffuseColor.rgb *= 0.77 + weathering * 0.10 + aggregate * 0.14 + grain * 0.13;
    float shoulder = smoothstep(1.7, 3.9, abs(asphaltPosition.x));
    float dust = smoothstep(0.28, 0.76, weathering + aggregate * 0.16);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.23, 0.17), dust * (0.12 + shoulder * 0.40));
    ${edge ? `
      vec2 p = asphaltPosition.xz;
      float distanceToForest = ${(RUNNER_CONFIG.segmentLength / 2).toFixed(1)} - p.y * ${edge.toFixed(1)};
      float brokenEdge = (soilNoise(p, 0.9) - 0.5) * 1.65 + (soilNoise(p, 3.4) - 0.5) * 0.45;
      float spread = 1.0 - smoothstep(0.95, 4.7, distanceToForest + brokenEdge - shoulder * 0.8);
      float dirt = max(spread, 1.0 - smoothstep(0.0, 0.7, distanceToForest));
      diffuseColor.rgb = mix(diffuseColor.rgb, ruinedSoilColor * soilTint(p), dirt);
    ` : ''}
  `);
}

// Local coordinates keep the concrete grain fixed as a block travels with the track.
cityMaterial.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec3 cityPosition;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\ncityPosition = position;'
  );
  shader.fragmentShader = `
    varying vec3 cityPosition;
    float cityHash(vec3 p) {
      p = fract(p * 0.3183099 + 0.13) * 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float cityNoise(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(cityHash(i), cityHash(i + vec3(1,0,0)), f.x),
            mix(cityHash(i + vec3(0,1,0)), cityHash(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(cityHash(i + vec3(0,0,1)), cityHash(i + vec3(1,0,1)), f.x),
            mix(cityHash(i + vec3(0,1,1)), cityHash(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
  ` + shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    float grain = cityHash(floor(cityPosition * 37.0));
    float stain = cityNoise(cityPosition * vec3(2.4, 0.43, 2.4));
    float mottling = cityNoise(cityPosition * 6.7);
    float streak = cityNoise(cityPosition * vec3(7.5, 0.26, 7.5));
    float soot = smoothstep(0.29, 0.75, stain + mottling * 0.11 + streak * 0.17);
    diffuseColor.rgb *= 0.55 + grain * 0.13 + soot * 0.34;
  `);
};

buildingMaterial.onBeforeCompile = shader => {
  cityMaterial.onBeforeCompile(shader);
  shader.vertexShader = 'varying vec3 facadeNormal;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nfacadeNormal = normal;'
  );
  shader.fragmentShader = 'varying vec3 facadeNormal;\n' + shader.fragmentShader.replace(
    'diffuseColor.rgb *= 0.55 + grain * 0.13 + soot * 0.34;',
    `
      float detail = 1.0 - smoothstep(13.0, 40.0, 1.0 / gl_FragCoord.w);
      float wall = 1.0 - smoothstep(0.13, 0.74, abs(normalize(facadeNormal).y));
      float streaks = smoothstep(0.55, 0.85, streak) * smoothstep(0.26, 0.61, stain);
      float exposed = smoothstep(0.48, 0.75, mottling) * smoothstep(0.32, 0.73, stain);
      float grime = 1.0 - smoothstep(0.1, 2.8, cityPosition.y);
      float brightness = 0.67 + soot * 0.36 + (grain - 0.5) * 0.12 * detail;
      diffuseColor.rgb *= brightness * (1.0 - wall * (streaks * 0.27 + grime * 0.12));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.34, 1.13, 0.89),
        exposed * wall * 0.50);
    `
  );
};

function buildFacade(add, terrain, width, stories, material, seed, floorHeight, addWindowFire, openStreetWindow) {
  const office = material === palette.office;
  const bays = Math.max(2, Math.round(width / (office ? 1.32 : 1.65)));
  const span = width / bays;
  const column = office ? 0.17 : material === palette.concrete ? 0.29 : 0.46;
  const brick = material === palette.brick;
  for (let bay = 0; bay < bays; bay++) {
    const x = (bay + 0.5) * span - width / 2;
    const randomCut = (seed * 7 + bay * 11) % 9;
    const top = Math.max(1, stories - Math.floor(randomCut / 3));
    for (let row = 0; row < top; row++) {
      const y = terrain + row * floorHeight;
      const color = material[(seed + bay * 3 + row) % material.length];
      const jamb = x - span / 2 + column / 2;
      add(block, color, jamb, y + floorHeight * 0.5, 0,
        column, floorHeight, 0.39);
      if (brick && (seed + bay + row) % 3 === 0) {
        for (let course = 0; course < 5; course++) {
          add(block, palette.exposedBrick[(seed + course) % 3],
            jamb + (course % 2 ? -0.035 : 0.035), y + 0.86 + course * 0.105, 0.201,
            column * (course === 4 ? 0.42 : 0.73), 0.078, 0.024);
        }
      }
      if (bay === bays - 1) {
        add(block, color, x + span / 2 - column / 2, y + floorHeight * 0.5, 0,
          column, floorHeight, 0.39);
      }
      const torn = row === top - 1 && (bay + seed) % 3 !== 0;
      const sill = row === 0 ? 0.32 : office ? 0.29 : 0.69;
      add(block, color, x, y + sill * 0.5, 0, span - column * 2, sill, 0.32);
      const streetOpening = row === 0 && (openStreetWindow || addWindowFire) && bay === Math.floor(bays / 2);
      if (streetOpening) addWindowFire?.(x, y + sill, span - column * 2);
      if (row > 0) {
        add(block, material[(seed + 1) % material.length], x, y + sill + 0.02, 0.15,
          span - column * 1.2, office ? 0.058 : 0.10, office ? 0.20 : 0.33);
      }
      if (!torn) {
        add(block, color, x, y + floorHeight - 0.22, 0, span - column * 2, 0.44, 0.32);
        const opening = streetOpening ? 6 : (bay * 13 + row * 5 + seed) % 7;
        if (opening < 4) {
          const glazed = office ? opening < 3 : opening === 0;
          add(block, glazed ? palette.glassShards[(bay + row) % 3] : palette.interior, x, y + 1.54, -0.22,
            span - column * 2 + 0.03, floorHeight - sill - 0.36, 0.065);
          if (glazed) {
            add(block, palette.steel, x, y + 1.54, -0.15, 0.036, floorHeight - sill - 0.42, 0.05);
            add(block, palette.glassShards[0], x, y + 1.92, -0.16, span - column * 2, 0.043, 0.034);
            add(glassShard, palette.glassShards[(bay + row + 1) % 3], x + (span - column * 2) * 0.22,
              y + (floorHeight + sill) * 0.5, -0.18, (span - column * 2) * 0.42, 0.76, 1, 0, 0, -0.37);
          }
        } else {
          add(block, palette.steel, x + 0.17, y + 1.50, -0.03, 0.048, 1.46, 0.05, 0, 0, 0.13);
          if (opening % 2 !== 0 || office) {
            add(glassShard, palette.glassShards[(bay + row) % 3], x - 0.14, y + sill + 0.39, 0.075,
              span * 0.38, 0.75, 1, 0, 0, -0.075);
          }
        }
        if (!office && row > 0 && (seed + bay) % 4 === 1) {
          add(block, color, x, y + 0.18, 0.43, span * 0.94, 0.17, 0.91, -0.105);
          for (const rail of [-0.31, 0.07, 0.37]) {
            add(block, palette.steel, x + rail * span, y + 0.44, 0.83, 0.039, 0.66, 0.042, 0.18);
          }
          add(block, palette.steel, x - 0.13, y + 0.70, 0.79, span * 0.63, 0.04, 0.041, 0, 0.08, 0.12);
        }
      } else {
        add(chunk, color, x - span * 0.31, y + sill + 0.09, 0, 0.53, 0.40, 0.35, 0.35, seed);
        add(chunk, palette.exposedBrick, x + span * 0.24, y + sill - 0.06, 0.13,
          0.35, 0.26, 0.23, 0.23, 0.55);
        for (const side of [-1, 1]) {
          add(block, palette.steel, x + span * 0.20 + side * 0.09, y + sill + 0.20, 0.10,
            0.028, 0.53, 0.028, side * 0.33, 0, side * -0.28);
        }
      }
    }
  }
}

function buildBuilding(add, x, z, width, depth, stories, seed, random, office, fires, openStreetWindow = false) {
  const material = office ? palette.office : seed % 3 === 0 ? palette.brick : palette.concrete;
  const floor = office ? 3.02 : 2.82;
  const edges = [
    [0, depth / 2, width, 0], [width / 2, 0, depth, Math.PI / 2],
    [0, -depth / 2, width, Math.PI], [-width / 2, 0, depth, -Math.PI / 2]
  ];
  edges.forEach(([dx, dz, span, yaw], side) => {
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const face = (shape, color, u, y, v, w, h, d, pitch = 0, turn = 0, roll = 0) => {
      add(shape, color, x + dx + u * cos + v * sin, y, z + dz - u * sin + v * cos, w, h, d,
        pitch, yaw + turn, roll);
    };
    const streetFacing = Math.sign(dx) === -Math.sign(x);
    const addWindowFire = fires && streetFacing ? (u, y, opening) => {
      fires.push({
        x: x + dx + sin * 0.20, y, z: z + dz - u * sin,
        width: Math.max(1.25, opening * 1.65), height: 5.2, flameHeight: 1.75
      });
    } : undefined;
    buildFacade(face, -0.08, span, stories, material, seed + side * 13, floor,
      addWindowFire, streetFacing && openStreetWindow);
  });
  for (let level = 1; level < stories - 1; level++) {
    const missingHalf = (seed + level) % 3 === 0;
    add(block, palette.concrete[level % 4], x + (missingHalf ? width * 0.17 : 0),
      level * floor - 0.13, z, width * (missingHalf ? 0.59 : 0.98), 0.24, depth * 0.96);
  }
  const core = (stories - 1) * floor;
  add(block, palette.interior, x + width * 0.18, core * 0.5 - 0.11, z - depth * 0.11,
    width * 0.22, core, depth * 0.33);
  add(block, palette.asphalt, x, -0.105, z, width + 1.62, 0.12, depth + 0.97);
  // Broken roof slab and rubble spilling onto the sidewalk.
  add(block, material[2], x + width * 0.18, floor * (stories - 1), z - depth * 0.11,
    width * 0.48, 0.26, depth * 0.58, 0.18, 0.08, -0.13);
  const roofY = floor * (stories - 1);
  for (const offset of [-0.19, 0.04, 0.24]) {
    add(block, palette.steel, x + width * 0.23, roofY + offset * 0.40, z + depth * offset,
      width * 0.62, 0.075, 0.095, 0.08, offset * 0.26, -0.12);
  }
  const side = Math.sign(x);
  for (let piece = 0; piece < 14; piece++) {
    const size = 0.12 + random() ** 2 * 0.79;
    add(chunk, palette.rubble[piece % 3], x - side * (width / 2 + random() * 1.35),
      size * 0.24 - 0.035, z + (random() - 0.5) * depth,
      size * 1.38, size * 0.83, size, random(), random() * Math.PI);
  }
}

let roadGeometry;
export function createRuinedCity(index, halfTrack, length, random, hasReaperCrossing, forestEdge) {
  const fires = [];
  const geometry = facets(add => {
    for (const side of [-1, 1]) {
      const shoulderCut = forestEdge ? (side > 0 ? 2.4 : 3.2) : 0;
      const curbCut = shoulderCut + (forestEdge ? 0.5 : 0);
      if (index === 1 && side < 0) {
        const opening = 6.4;
        const pavement = (length - opening) / 2;
        for (const end of [-1, 1]) {
          const z = end * (opening + pavement) / 2;
          add(block, palette.concrete[0], side * (halfTrack + 0.73), -0.003, z, 1.46, 0.13, pavement);
          add(block, palette.concrete[2], side * (halfTrack + 0.11), 0.017, z, 0.23, 0.19, pavement);
        }
      } else {
        add(block, palette.concrete[0], side * (halfTrack + 0.73), -0.003,
          -forestEdge * shoulderCut / 2, 1.46, 0.13, length - shoulderCut);
        add(block, palette.concrete[2], side * (halfTrack + 0.11), 0.017,
          -forestEdge * curbCut / 2, 0.23, 0.19, length - curbCut);
      }
      if (forestEdge) {
        for (let piece = 0; piece < 3; piece++) {
          add(chunk, palette.concrete[piece % 3], side * (halfTrack + 0.24 + piece * 0.39), 0.012,
            forestEdge * (length / 2 - shoulderCut + 0.16 + piece * 0.31),
            0.42 - piece * 0.065, 0.15 - piece * 0.022, 0.49 - piece * 0.07, 0.12, side * piece * 0.64);
        }
      }
      for (const z of [-3.6, 0.15, 3.63]) {
        if (forestEdge * z > 1) continue;
        add(block, palette.marking, side * halfTrack * 0.315, 0.002, z, 0.076, 0.004, 1.3);
      }
      for (let row = 0; row < 3; row++) {
        const seed = index * 17 + row * 11 + Number(side > 0);
        const junctionSetback = index === 1 && side < 0 && row === 0 ? 2.9 : 0;
        const x = side * (halfTrack + 5.2 + row * 8.45 + random() * 1.4 + junctionSetback);
        const z = (random() - 0.5) * (row === 0 ? 1.8 : 2.6);
        const stories = 2 + row * 2 + seed % 3;
        const width = 4.8 + random() * 1.8;
        const depth = 6.0 + random() * 1.4;
        const kind = row === 0 ? index === 3 ? 1 : (index + (side > 0 ? 1 : 0)) % 5 : -1;
        const street = x - side * width / 2;
        if (row === 0 && hasReaperCrossing) {
          // The two street-facing buildings frame a clear alley across the full block.
          const alleyDepth = length * 0.25;
          const buildingOffset = length * 0.35;
          buildBuilding(add, x, -buildingOffset, width, alleyDepth, stories, seed, random, false, fires);
          buildBuilding(add, x, buildingOffset, width, alleyDepth, stories + 1, seed + 1, random, false,
            undefined, true);
        } else if (kind === 1 || kind === 2) {
          addBurntShops(add, x, z, width, depth, random);
          fires.push({ x: street + side * 0.18, y: 0.08, z: z + depth * 0.18,
            height: 6.0, width: 2.6, flameHeight: 2.35 });
        } else if (kind === 3) {
          addRuinedWorkshop(add, x, z, width, depth, random);
          fires.push({ x: street + side * 0.10, y: 0.68, z: z + depth * 0.24,
            height: 5.6, width: 2.3, flameHeight: 1.9 });
        } else {
          buildBuilding(add, x, z, width, depth, stories, seed, random,
            row === 2 || row === 1 && seed % 2 === 0, row === 0 ? fires : undefined);
        }
      }
    }
    if (index === 1) {
      add(block, palette.asphalt, -halfTrack - 2.12, -0.048, 0, 4.24, 0.094, 6.4);
      for (const z of [-2.7, -1.35, 0, 1.35, 2.7]) {
        add(block, palette.marking, -halfTrack - 0.43, 0.007, z, 0.66, 0.012, 0.47);
      }
      addBusWreck(add, -halfTrack - 2.65);
    }
  });
  const group = new THREE.Group();
  group.name = 'Burning city block';
  if (roadGeometry?.parameters.width !== halfTrack * 2 || roadGeometry.parameters.height !== length) {
    roadGeometry = new THREE.PlaneGeometry(halfTrack * 2, length).rotateX(-Math.PI / 2);
  }
  const road = new THREE.Mesh(roadGeometry, roadMaterials.get(forestEdge));
  road.position.y = 0.001;
  road.receiveShadow = true;
  const walls = new THREE.Mesh(geometry, buildingMaterial);
  walls.castShadow = walls.receiveShadow = true;
  group.add(road, walls);
  return { group, fires };
}

function addBusWreck(add, x) {
  const paint = palette.storefront[2];
  add(block, palette.steel, x, 0.52, 0, 2.33, 0.44, 7.55);
  add(block, paint, x, 1.05, 0, 2.36, 0.78, 7.62);
  add(block, palette.interior, x, 1.42, 0, 2.14, 0.12, 7.42);
  add(block, palette.concrete[1], x - 0.08, 2.75, -0.58, 2.4, 0.18, 6.6, 0.04, 0.02, 0.07);
  add(block, palette.interior, x, 1.65, 3.74, 2.24, 0.30, 0.17);
  add(block, palette.steel, x, 0.59, 3.86, 2.42, 0.16, 0.15, 0, 0.04, 0);
  for (const side of [-1, 1]) {
    const edge = x + side * 1.13;
    for (const z of [-3.55, -2.35, -1.15, 0.05, 1.25, 2.45, 3.55]) {
      add(block, palette.steel, edge, 2.14, z, 0.095, 1.22, 0.105, 0, 0, side * 0.035);
    }
    for (const z of [-2.51, 2.51]) {
      add(wheel, palette.tire, edge, 0.47, z, 1.7, 1.48, 1.48);
      add(wheel, palette.rubble[1], edge + side * 0.17, 0.47, z, 0.28, 0.62, 0.62);
    }
    add(block, palette.tailLight, x + side * 0.94, 1.14, 3.83, 0.18, 0.25, 0.045);
  }
}

export function createCarWreck(index) {
  const paint = palette.rust[index % palette.rust.length];
  const metal = palette.steel;
  const geometry = facets(add => {
    add(block, metal, 0, 0.31, 0, 1.56, 0.28, 3.11);
    add(block, paint, 0, 0.55, -0.91, 1.66, 0.34, 1.17, -0.04);
    add(block, paint, 0, 0.51, 1.17, 1.61, 0.40, 0.74, 0.04);
    add(block, paint, -0.02, 1.15, 0.20, 1.29, 0.14, 1.15, -0.06, 0, 0.07);
    add(block, metal, 0, 0.72, 0.99, 1.44, 0.095, 0.13);
    add(block, palette.interior, 0, 0.50, -1.51, 0.76, 0.19, 0.08);
    add(block, metal, 0, 0.32, -1.59, 1.63, 0.13, 0.12, 0, -0.03, 0.04);
    add(block, palette.interior, 0, 0.53, 1.55, 0.37, 0.135, 0.05);
    add(block, palette.rubble[1], 0, 0.53, 1.58, 0.26, 0.075, 0.016);
    add(block, palette.interior, 0, 0.48, 0.15, 1.36, 0.13, 1.51);
    add(block, metal, -0.26, 0.69, 0.35, 0.49, 0.42, 0.37, -0.19);
    for (const side of [-1, 1]) {
      add(block, paint, side * 0.75, 0.59, 0.28, 0.15, 0.34, 1.60, 0, 0, side * 0.12);
      add(block, metal, side * 0.81, 0.71, 0.42, 0.036, 0.055, 0.18);
      add(block, metal, side * 0.82, 0.57, 0.73, 0.026, 0.28, 0.035);
      add(block, metal, side * 0.64, 0.91, -0.48, 0.082, 0.54, 0.086, 0.64);
      add(block, metal, side * 0.67, 0.92, 0.21, 0.09, 0.47, 0.10, 0, 0, side * 0.16);
      add(block, paint, side * 0.64, 0.92, 0.82, 0.15, 0.51, 0.13, -0.54);
      add(glassShard, palette.glassShards[side > 0 ? 1 : 0], side * 0.47, 0.84, 0.92,
        0.26, 0.22, 1, -0.54, 0, side * 0.22);
      add(block, palette.lamp, side * 0.57, 0.52, -1.51, 0.29, 0.12, 0.12);
      for (const z of [-1.03, 1.09]) {
        add(wheel, palette.tire, side * 0.76, 0.29, z, 1, 1, 1, side * 0.12);
        add(wheel, palette.rubble[1], side * 0.861, 0.29, z, 0.15, 0.55, 0.55);
      }
    }
    add(block, palette.steel, -0.20, 0.38, 1.56, 1.12, 0.095, 0.17, 0.11, -0.09, -0.09);
  });
  geometry.scale(1.23, 1.48, 1.42);
  geometry.computeBoundingBox();
  geometry.translate(0, -geometry.boundingBox.min.y, 0);
  const { min, max } = geometry.boundingBox;
  const hitbox = {
    minY: 0,
    maxY: max.y,
    hx: Math.max(-min.x, max.x),
    hz: Math.max(-min.z, max.z)
  };
  const mesh = new THREE.Mesh(geometry, cityMaterial);
  const tailLights = facets(add => {
    for (const side of [-1, 1]) {
      add(block, 0x9e3930, side * 0.60 * 1.23, max.y * 0.50, 1.59 * 1.42, 0.31, 0.15, 0.075);
    }
  });
  mesh.add(new THREE.Mesh(tailLights, new THREE.MeshBasicMaterial({ vertexColors: true })));
  mesh.name = 'Burnt-out car obstacle';
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, hitbox };
}

let barrierGeometry;
export function createRoadBarrier() {
  barrierGeometry ??= facets(add => {
    add(block, palette.rubble[0], 0, 0.115, 0, 1.78, 0.23, 0.58);
    add(block, palette.concrete[2], 0, 0.39, 0, 1.70, 0.34, 0.40);
    add(block, palette.concrete[0], -0.19, 0.63, 0, 1.33, 0.19, 0.27, 0, 0, -0.05);
    for (const x of [-0.57, -0.13, 0.31, 0.57]) {
      add(block, palette.marking, x, 0.415, 0.205, 0.13, 0.20, 0.016, 0, 0, -0.29);
    }
  });
  const mesh = new THREE.Mesh(barrierGeometry, cityMaterial);
  mesh.name = 'Broken road barrier obstacle';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
