import { batchSnowParts } from './ScenerySnow.js';
/* Procedural scenery recycled with each section of the runner track. */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { getRunnerTexture } from '../theme/materials.js';
import { createMeadow, meadowTexture, meadowStoneTexture } from './Meadow.js';
import { createRiverDetails } from './River.js';
import { createRunnerArch } from './RunnerArch.js';
import { createKangaroo, createRunnerScenery, createWinterAnimals } from './RunnerScenery.js';

import { createCanopyGeometry, createBroadleafTrunk } from './Woodland.js';
import { flagstones } from './Flagstones.js';
import { createWinterFir } from './WinterFir.js';
import { createRuinedSection } from './RuinedScenery.js';
import { SceneryGroup, freezeLocalMatrix } from './SceneryGroup.js';
import { ruinedSoilMaterial } from './RuinedSoil.js';

function createGrassTuftGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.036, 0, 0, 0.002, 0, 0, -0.066, 0.13, 0.012,
    -0.014, 0, 0, 0.022, 0, 0, 0.025, 0.18, -0.018,
    0.009, 0, 0, 0.037, 0, 0, 0.075, 0.11, 0.027
  ], 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createPalmFrondGeometry() {
  const vertices = [];
  const height = x => Math.sin(x * Math.PI) * 0.19 - x * x * 0.16;
  for (let pair = 0; pair < 7; pair++) {
    const x = 0.06 + pair * 0.115;
    const next = x + 0.135;
    const tip = x + 0.255 - pair * 0.012;
    const spread = Math.sin((pair + 1) * Math.PI / 9) * (0.32 - pair * 0.019);
    for (const side of [-1, 1]) {
      vertices.push(x, height(x), 0, next, height(next), side * 0.026,
        tip, height(tip) - spread * 0.28, side * spread);
    }
  }
  vertices.push(0, 0, 0, 0.88, height(0.88), -0.025, 1, height(1), 0,
    0, 0, 0, 1, height(1), 0, 0.88, height(0.88), 0.025);
  const frond = new THREE.BufferGeometry();
  frond.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  frond.computeVertexNormals();
  return frond;
}

// Three r128 does not cull individual instances. Keep the original order and
// only upload a new prefix when the visible set changes (at most 24 parts).
function foliageBatch(mesh, perTree = 0) {
  const matrices = mesh.instanceMatrix.array.slice();
  const colors = mesh.instanceColor?.array.slice();
  const transform = new THREE.Matrix4();
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const boxes = Array.from({ length: mesh.count }, (_, i) =>
    mesh.geometry.boundingBox.clone().applyMatrix4(transform.fromArray(matrices, i * 16)).expandByScalar(.02));
  let previous = (1 << boxes.length) - 1;
  const casts = mesh.castShadow;
  return (view, shadow, trees) => {
    const limit = perTree ? trees * perTree : boxes.length;
    let mask = 0, inShadow = false;
    for (let i = 0; i < limit; i++) {
      const caster = casts && shadow && shadow.intersectsBox(boxes[i]);
      if (caster) inShadow = true;
      if (!view || caster || view.intersectsBox(boxes[i])) mask |= 1 << i;
    }
    mesh.castShadow = view ? inShadow : casts;
    if (previous === mask) return;
    previous = mask;
    mesh.visible = mask !== 0;
    let count = 0;
    for (let i = 0; i < limit; i++) {
      if (!(mask & (1 << i))) continue;
      for (let j = 0; j < 16; j++) mesh.instanceMatrix.array[count*16+j] = matrices[i*16+j];
      if (colors) for (let j = 0; j < 3; j++) mesh.instanceColor.array[count*3+j] = colors[i*3+j];
      count++;
    }
    mesh.count = count;
    if (count) {
      mesh.instanceMatrix.needsUpdate = true;
      if (colors) mesh.instanceColor.needsUpdate = true;
    }
  };
}

export function createTrackSegments() {
  const { trackWidth, trackHeight, segmentLength, segmentCount, lanes } = RUNNER_CONFIG;
  const loopLength = segmentLength * segmentCount;
  const landmarks = [
    { section: 1, side: 1, kind: 'cabin', x: 9.65, gap: 2.95 },
    { section: 3, side: -1, kind: 'tower', x: 10.25, gap: 2.15 },
    { section: 5, side: 1, kind: 'tapirs', x: 8.55, gap: 2.05 },
    { section: 8, side: -1, kind: 'cabin', x: 9.65, gap: 2.95 },
    { section: 10, side: 1, kind: 'tower', x: 10.25, gap: 2.15 },
    { section: 12, side: -1, kind: 'tapirs', x: 8.55, gap: 2.05 }
  ].filter(landmark => landmark.section < segmentCount);
  const archSegments = Array.from({ length: segmentCount }, (_, index) => index)
    .filter(index => index % 3 === 2);
  // Keep the side pennants clear of the tree crowns on the banner segment.
  const archHalfWidth = trackWidth / 2 + 3.9;
  const archHalfDepth = 1.55;
  const crownHalfWidth = 2.9;
  const crownHalfDepth = 2.7;
  const { mortar, paving, grass, bark, leaves } = RUNNER_THEME.track;
  const textureLoader = new THREE.TextureLoader();
  const material = color => new THREE.MeshLambertMaterial({ color });
  const mortarMaterial = material(mortar);
  const grassTexture = meadowTexture();
  grassTexture.repeat.set(18, 1);
  const stoneTexture = meadowStoneTexture();
  const rockMaterial = new THREE.MeshLambertMaterial({
    vertexColors: true, side: THREE.DoubleSide, map: stoneTexture
  });
  const jointMaterial = material(0x465929);
  const leafMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const grassMaterial = new THREE.MeshLambertMaterial({ color: grass, map: grassTexture });
  const terrainTiles = [];
  const barkMaterial = new THREE.MeshLambertMaterial({ color: bark, map: getRunnerTexture('bark') });
  const canopyUrl = new URL('../../../../assets/art/runner-canopy.jpg', import.meta.url);
  const canopyTexture = textureLoader.load(canopyUrl.href);
  canopyTexture.wrapS = THREE.RepeatWrapping;
  canopyTexture.wrapT = THREE.MirroredRepeatWrapping;
  canopyTexture.repeat.set(2, 1.5);
  canopyTexture.anisotropy = 4;
  const canopyMaterial = new THREE.MeshLambertMaterial({ map: canopyTexture, vertexColors: true, side: THREE.DoubleSide });
  const snowCover = { value: 0 };
  canopyMaterial.onBeforeCompile = shader => {
    shader.uniforms.snowCover = snowCover;
    shader.vertexShader = 'varying float runnerCanopyHeight;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nrunnerCanopyHeight = position.y;'
    ).replace('#include <lights_lambert_vertex>', `
      #include <lights_lambert_vertex>
      // Thin leaves transmit sunlight when the camera sees their underside.
      #ifdef DOUBLE_SIDED
        vLightBack = mix(vLightBack, vLightFront, .76);
        vIndirectBack = mix(vIndirectBack, vIndirectFront, .76);
      #endif
    `);
    shader.fragmentShader = 'varying float runnerCanopyHeight;\nuniform float snowCover;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.89, 0.93, 0.96),
          snowCover * smoothstep(0.12, 0.74, runnerCanopyHeight));
      `);
  };
  const tuftMaterial = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const frondMaterial = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const jungleLeaves = [0x416b3b, 0x66883f, 0x879c47, 0x577a48];
  const sandstoneUrl = new URL('../../../../assets/art/runner-sandstone.jpg', import.meta.url);
  const sandstone = textureLoader.load(sandstoneUrl.href);
  sandstone.anisotropy = 4;
  const pavingMaterial = new THREE.MeshLambertMaterial({ map: sandstone, vertexColors: true });
  function coverGroundWithSnow(surface, coverage) {
    surface.customProgramCacheKey = () => `runner-ground-snow-${coverage}`;
    surface.onBeforeCompile = shader => {
      shader.uniforms.groundSnow = snowCover;
      shader.vertexShader = 'varying vec2 snowPosition;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          snowPosition = (instanceMatrix * vec4(position, 1.0)).xz;
        #else
          snowPosition = position.xz;
        #endif
      `);
      shader.fragmentShader = 'varying vec2 snowPosition;\nuniform float groundSnow;\n' +
        shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          float drift = sin(snowPosition.x * 1.6 + cos(snowPosition.y * 1.3)) * 0.5 + 0.5;
          float grain = fract(sin(dot(floor(snowPosition * 46.0), vec2(12.9898, 78.233))) * 43758.5453);
          vec3 snow = mix(vec3(0.75, 0.85, 0.94), vec3(0.98, 0.99, 1.0), 0.62 + drift * 0.28 + grain * 0.10);
          diffuseColor.rgb = mix(diffuseColor.rgb, snow, groundSnow * ${coverage.toFixed(2)});
        `);
    };
  }
  coverGroundWithSnow(grassMaterial, 0.98);
  coverGroundWithSnow(rockMaterial, 0.63);
  coverGroundWithSnow(jointMaterial, 0.81);
  coverGroundWithSnow(mortarMaterial, 0.88);
  coverGroundWithSnow(pavingMaterial, 0.74);

  const floorGeometry = new THREE.BoxGeometry(trackWidth, trackHeight, segmentLength);
  const terrainWidth = 216;
  const grassGeometry = new THREE.PlaneGeometry(terrainWidth, segmentLength);
  grassGeometry.rotateX(-Math.PI / 2);
  const waterGapHalfLength = 2;
  const bankLength = segmentLength / 2 - waterGapHalfLength;
  const bankFloor = new THREE.BoxGeometry(trackWidth, trackHeight, bankLength);
  const waterLevel = -0.52;
  const waterMaterial = new THREE.MeshPhongMaterial({
    color: 0x408d88, emissive: 0x05202b, shininess: 38, specular: 0x080e0f, transparent: true, opacity: 0.41, depthWrite: false
  });
  const riverTints = [
    { name: 'reflection', normal: new THREE.Color().setRGB(0.58, 0.83, 0.88) },
    { name: 'shallows', normal: new THREE.Color().setRGB(0.32, 0.67, 0.53) },
    { name: 'foam', normal: new THREE.Color().setRGB(0.65, 0.84, 0.73) }
  ].map(tint => ({ ...tint, uniform: { value: tint.normal.clone() } }));
  const riverTime = { value: 0 };
  const puddleGeometry = new THREE.PlaneGeometry(2, 2);
  puddleGeometry.rotateX(-Math.PI / 2);
  const puddleMaterial = new THREE.MeshPhongMaterial({
    color: 0x30434a, specular: 0xb7cbd7, shininess: 110,
    transparent: true, opacity: 0.77, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1
  });
  puddleMaterial.onBeforeCompile = shader => {
    shader.uniforms.puddleTime = riverTime;
    shader.vertexShader = 'varying vec2 puddlePosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\npuddlePosition = position.xz;'
    );
    shader.fragmentShader = 'varying vec2 puddlePosition;\nuniform float puddleTime;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float angle = atan(puddlePosition.y, puddlePosition.x + 0.0001);
        float edge = length(puddlePosition) + 0.09 * sin(angle * 3.0) + 0.06 * cos(angle * 5.0) + 0.025 * sin(angle * 12.0);
        float haze = 0.5 + 0.5 * sin(puddlePosition.x * 5.0 + sin(puddlePosition.y * 7.0));
        float grazing = pow(1.0 - abs(normalize(vViewPosition).y), 3.0);
        float rim = smoothstep(0.72, 0.83, edge) * (1.0 - smoothstep(0.86, 0.97, edge));
        float phase = fract(puddleTime * 1.55);
        float radius = length(puddlePosition - vec2(-0.18, 0.12));
        float ripple = (1.0 - smoothstep(0.012, 0.045, abs(radius - phase * 0.75))) * (1.0 - phase);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.48, 0.56, 0.61),
          grazing * (0.24 + haze * 0.19) + rim * 0.20 + ripple * 0.12);
        diffuseColor.a *= (1.0 - smoothstep(0.84, 1.0, edge)) * (0.76 + grazing * 0.24);
      `);
  };
  const rainPuddles = [];
  waterMaterial.onBeforeCompile = shader => {
    shader.uniforms.riverTime = riverTime;
    for (const { name, uniform } of riverTints) shader.uniforms[name + 'Tint'] = uniform;
    shader.vertexShader = 'attribute float bankSide; varying vec3 riverPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nriverPosition = vec3(position.xz, bankSide);'
    );
    shader.fragmentShader = `varying vec3 riverPosition;
      uniform float riverTime;
      uniform vec3 reflectionTint, shallowsTint, foamTint;
    ` +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float drift = riverPosition.x - riverTime * 1.3;
        float waves = sin(riverPosition.y * 11.0 + sin(drift * 1.4) * 1.8);
        float crossWave = sin(riverPosition.y * 7.1 + drift * 2.7);
        float ripples = sin(riverPosition.y * 24.0 - drift * 0.8 + crossWave);
        float glint = smoothstep(0.65, 1.3, 0.72 * waves + 0.38 * crossWave + 0.24 * ripples);
        float current = 0.5 + 0.5 * sin(drift * 0.8 + riverPosition.y * 2.4);
        diffuseColor.rgb *= 0.78 + 0.28 * current + waves * 0.09 + ripples * 0.04;
        diffuseColor.rgb = mix(diffuseColor.rgb, reflectionTint, glint * 0.36);
        float edge = abs(riverPosition.z) + waves * .018 + crossWave * .025;
        float foam = smoothstep(.925,.975,edge) + .62 * smoothstep(.87,.9,edge) * (1.-smoothstep(.9,.91,edge));
        diffuseColor.rgb = mix(diffuseColor.rgb, shallowsTint, smoothstep(.43,.98,edge)*.6);
        float sparkle = smoothstep(.84,.94,glint);
        diffuseColor.rgb = mix(diffuseColor.rgb, foamTint, foam+sparkle*(1.-foam));
        diffuseColor.a = mix(diffuseColor.a,.73,max(foam,sparkle));
      `);
  };
  const riverBankMaterial = material(0x665343);
  coverGroundWithSnow(riverBankMaterial, 0.77);
  const riverBedMaterial = material(0x275557);
  const bridgeWidth = (lanes[1] - lanes[0]) * 0.86;
  const addRiverDetails = createRiverDetails(bridgeWidth, waterGapHalfLength, waterLevel, trackWidth, riverEdges);

  function riverEdges(x) {
    const outside = Math.max(0, Math.abs(x) - trackWidth / 2);
    const blend = Math.min(1, outside / 9);
    const bend = blend * (Math.sin(x * 0.13) * 0.8 + Math.sin(x * 0.36) * 0.22);
    const width = waterGapHalfLength + blend * (0.46 + Math.cos(x * 0.28) * 0.22);
    return [bend - width, bend + width];
  }

  function riverStrip(edges) {
    const positions = [];
    const uvs = [];
    const indices = [];
    const bankWidth = (terrainWidth - trackWidth) / 2;
    const columnsPerSide = Math.ceil(bankWidth / 2);
    const xValues = Array.from({ length: 2 * columnsPerSide + 3 }, (_, index) => {
      const side = index - columnsPerSide - 1;
      if (side === 0) return 0;
      return Math.sign(side) * (trackWidth / 2 + (Math.abs(side) - 1) * bankWidth / columnsPerSide);
    });
    xValues.forEach((x, index) => {
      for (const [z, y] of edges(x)) {
        positions.push(x, y, z);
        uvs.push(0.5 + x / terrainWidth, 0.5 - z / segmentLength);
      }
      if (index > 0) {
        const left = (index - 1) * 2;
        indices.push(left, left + 1, left + 2, left + 2, left + 1, left + 3);
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  const riverTerrain = [];
  for (const side of [-1, 1]) {
    const edge = x => riverEdges(x)[side < 0 ? 0 : 1];
    const upperEdge = x => edge(x) + side * Math.min(0.52, Math.max(0, Math.abs(x) - trackWidth / 2) * 0.2);
    const ground = riverStrip(x => {
      const points = [[upperEdge(x), -0.1], [side * segmentLength / 2, -0.1]];
      return side < 0 ? points.reverse() : points;
    });
    const bank = riverStrip(x => {
      const points = [[edge(x), waterLevel - 0.48], [upperEdge(x), -0.1]];
      return side < 0 ? points.reverse() : points;
    });
    riverTerrain.push([ground, grassMaterial], [bank, riverBankMaterial]);
  }
  const surface = riverStrip(x => riverEdges(x).map(z => [z, waterLevel]));
  const sides = Float32Array.from({ length: surface.attributes.position.count }, (_, i) => i % 2 ? 1 : -1);
  surface.setAttribute('bankSide', new THREE.BufferAttribute(sides, 1));
  riverTerrain.push([surface, waterMaterial]);
  riverTerrain.push([riverStrip(x => riverEdges(x).map(z => [z, waterLevel - 0.47])), riverBedMaterial]);
  const waterGaps = [];
  const joints = lanes.slice(1).map((lane, index) => (lanes[index] + lane) / 2);
  const laneEdges = [-trackWidth / 2, ...joints, trackWidth / 2];
  const jointWidth = 0.105;
  const jointGeometries = joints.map(joint => {
    const geometry = new THREE.PlaneGeometry(jointWidth, segmentLength);
    geometry.rotateX(-Math.PI / 2);
    const uv = geometry.getAttribute('uv');
    for (let index = 0; index < uv.count; index++) {
      const x = joint + (uv.getX(index) - 0.5) * jointWidth;
      uv.setX(index, 0.5 + x / terrainWidth);
    }
    return geometry;
  });
  const bankJoints = jointGeometries.map(geometry => geometry.clone().scale(1, 1, bankLength / segmentLength));
  const tuftGeometry = createGrassTuftGeometry();
  const tuftsPerJoint = 7;
  const trunkGeometry = new THREE.CylinderGeometry(0.16, 0.42, 1, 9, 4);
  const branchGeometry = new THREE.CylinderGeometry(0.07, 0.17, 1, 7);
  const broadleafTrunk = createBroadleafTrunk();
  const canopyGeometry = createCanopyGeometry();
  const palmTrunkGeometry = new THREE.CylinderGeometry(0.13, 0.25, 1, 7);
  const frondGeometry = createPalmFrondGeometry();
  const winterFirs = [createWinterFir(0), createWinterFir(1)];
  const ornamentGeometry = new THREE.SphereGeometry(1, 8, 6);
  const starOutline = new THREE.Shape();
  for (let point = 0; point < 10; point++) {
    const angle = Math.PI / 2 + point * Math.PI / 5;
    const radius = point % 2 ? 0.45 : 1;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (point === 0) starOutline.moveTo(x, y);
    else starOutline.lineTo(x, y);
  }
  starOutline.closePath();
  const starGeometry = new THREE.ExtrudeGeometry(starOutline, {
    depth: 0.19, bevelEnabled: true, bevelSize: 0.052, bevelThickness: 0.055, bevelSegments: 1
  });
  starGeometry.translate(0, 0, -0.095);
  const ornamentMaterial = new THREE.MeshPhongMaterial({ shininess: 38, specular: 0xead8b8 });
  const starMaterial = new THREE.MeshPhongMaterial({ color: 0xffcf70, emissive: 0x483414, shininess: 35 });
  const ornamentColors = [0xc4434a, 0xe7b34f, 0x6bb2c1, 0xf3e2bd];
  const treeCount = 8, winterBroadleafCount = 2;
  const seasonalScenery = [];
  const landmarkSnow = [];
  const intactScenery = [];
  const ruinSites = [];
  const transform = new THREE.Object3D();
  const color = new THREE.Color();

  function addInstance(mesh, index, x, y, z, scaleX, scaleY, scaleZ, tint, yaw = 0, tilt = 0) {
    transform.position.set(x, y, z);
    transform.rotation.set(0, yaw, tilt);
    transform.scale.set(scaleX, scaleY, scaleZ);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
    mesh.setColorAt(index, color.setHex(tint));
  }

  function distanceAlongTrack(section, featureSection, z) {
    const distance = Math.abs((featureSection - section) * segmentLength + z);
    return Math.min(distance, loopLength - distance);
  }

  function clearLandmarks(section, side, x, z, radius) {
    for (const landmark of landmarks) {
      if (side === landmark.side && distanceAlongTrack(section, landmark.section, z) < landmark.gap + radius + 0.4) {
        x = Math.max(x, landmark.x + landmark.gap + radius + 0.35);
      }
    }
    return x;
  }

  const segments = Array.from({ length: segmentCount }, (_, index) => {
    const archIndex = archSegments.indexOf(index);
    const group = new SceneryGroup();
    group.position.z = segmentLength - index * segmentLength;

    const hasWaterGap = index % 7 === 6;
    const bankOffset = waterGapHalfLength + bankLength / 2;
    for (const z of hasWaterGap ? [-bankOffset, bankOffset] : [0]) {
      const floor = new THREE.Mesh(hasWaterGap ? bankFloor : floorGeometry, mortarMaterial);
      floor.position.set(0, -trackHeight / 2 - 0.035, z);
      floor.receiveShadow = true;
      group.add(floor);
      if (!hasWaterGap) intactScenery.push(floor);
    }
    if (hasWaterGap) {
      waterGaps.push(group);
      for (const [geometry, surface] of riverTerrain) {
        const mesh = new THREE.Mesh(geometry, surface);
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      addRiverDetails(group);
      intactScenery.push(...group.children);

    } else {
      const terrain = new THREE.Mesh(grassGeometry, grassMaterial);
      terrainTiles.push(terrain);
      terrain.position.y = -0.1;
      terrain.receiveShadow = true;
      group.add(terrain);
    }

    const landmark = landmarks.find(item => item.section === index);
    function bankPosition(x, z) {
      // Keep approach and exit clear of boulders, trunks and bushes.
      if (landmark?.kind === 'tapirs' && Math.abs(x)<11 && z>1) return -z;
      if (index%7===2 && Math.abs(x)<7 && z>1) return -z;
      if (!hasWaterGap) return z;
      const [near, far] = riverEdges(x);
      return z < 0 ? Math.min(z, near - 1) : Math.max(z, far + 1);
    }

    const puddles = new THREE.InstancedMesh(puddleGeometry, puddleMaterial, 7);
    group.userData.trackPuddles = [];
    for (let puddle = 0; puddle < puddles.count; puddle++) {
      const onTrack = puddle < 3;
      const side = (index + puddle) % 2 ? 1 : -1;
      const x = onTrack ? lanes[(index + puddle) % lanes.length] + (puddle - 1) * 0.28 :
        side * (trackWidth / 2 + 1.1 + ((index + puddle * 3) % 8) * 0.8);
      const offset = ((index * 13 + puddle * 11) % 19 - 9) * 0.45;
      const z = hasWaterGap && onTrack ? side * (waterGapHalfLength + 1.4) : bankPosition(x, offset);
      const size = 0.24 + ((index * 3 + puddle * 5) % 7) * 0.052;
      const y = onTrack ? 0.014 : -0.093;
      const width = size * 1.55;
      const yaw = (index + puddle) * 0.71;
      addInstance(puddles, puddle, x, y, z, width, 1, size, 0xffffff, yaw);
      if (onTrack) group.userData.trackPuddles.push({ x, y, z, width, depth: size, yaw });
    }
    puddles.visible = false;
    puddles.receiveShadow = true;
    rainPuddles.push(puddles);
    group.add(puddles);

    const tiles = new THREE.Mesh(flagstones(index, laneEdges, segmentLength,
      hasWaterGap ? waterGapHalfLength : 0, paving), pavingMaterial);
    tiles.receiveShadow = true;
    intactScenery.push(tiles);

    const tufts = new THREE.InstancedMesh(tuftGeometry, tuftMaterial, joints.length * tuftsPerJoint);
    tufts.receiveShadow = true;
    joints.forEach((joint, jointIndex) => {
      for (const z of hasWaterGap ? [-bankOffset, bankOffset] : [0]) {
        const strip = new THREE.Mesh(hasWaterGap ? bankJoints[jointIndex] : jointGeometries[jointIndex], jointMaterial);
        strip.position.set(joint, -0.028, z);
        strip.receiveShadow = true;
        group.add(strip);
        intactScenery.push(strip);
      }
      for (let tuft = 0; tuft < tuftsPerJoint; tuft++) {
        const variation = (tuft * 7 + index * 11 + jointIndex * 3) % 9;
        const along = (tuft + 0.2 + variation * 0.065) / tuftsPerJoint - 0.5;
        const z = hasWaterGap ? along * 2 * bankLength + Math.sign(along) * waterGapHalfLength : along * segmentLength;
        const size = 0.38 + variation * 0.04;
        const tint = leaves[(tuft + index + jointIndex) % leaves.length];
        addInstance(tufts, jointIndex * tuftsPerJoint + tuft, joint + (variation - 4) * 0.004, -0.028, z,
          size, size, size, tint, variation * 0.7);
      }
    });

    function createBroadleafMeshes(count) {
      const trunks = new THREE.InstancedMesh(broadleafTrunk, barkMaterial, count);
      const branches = new THREE.InstancedMesh(branchGeometry, barkMaterial, count * 2);
      const crowns = new THREE.InstancedMesh(canopyGeometry, canopyMaterial, count * 3);
      for (const mesh of [trunks, branches, crowns]) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      return { trunks, branches, crowns };
    }
    const trees = createBroadleafMeshes(treeCount);
    const { trunks, branches, crowns } = trees;
    const firCount = treeCount - winterBroadleafCount + 1;
    const firTrunks = new THREE.InstancedMesh(trunkGeometry, barkMaterial, firCount);
    const firCrowns = winterFirs.map(({ geometry, material }, variant) => {
      const count = Math.floor((firCount + 1 - ((variant + index) % 2)) / 2);
      const crown = new THREE.InstancedMesh(geometry, material, count);
      crown.name = 'Snow-covered fir crowns';
      crown.castShadow = crown.receiveShadow = true;
      return crown;
    });
    const maxOrnaments = Math.max(...winterFirs.map(model => model.ornaments.length));
    const ornaments = new THREE.InstancedMesh(ornamentGeometry, ornamentMaterial, firCount * maxOrnaments);
    const stars = new THREE.InstancedMesh(starGeometry, starMaterial, firCount);
    const winterScenery = new SceneryGroup();
    winterScenery.add(firTrunks, ...firCrowns, ornaments, stars);
    winterScenery.visible = false;
    firTrunks.castShadow = firTrunks.receiveShadow = true;
    let ornamentIndex = 0;

    function addChristmasFir(tree, x, z, height) {
      const yaw = index * 0.65 + tree * 1.8;
      const variant = (tree + index) % firCrowns.length;
      const trunkHeight = height * 0.56;
      const base = -0.1;
      addInstance(firTrunks, tree, x, base + trunkHeight / 2, z, 0.82, trunkHeight, 0.82, 0xffffff);
      addInstance(firCrowns[variant], Math.floor(tree / firCrowns.length), x, base, z,
        height, height, height, 0xffffff, yaw);
      const cosine = Math.cos(yaw), sine = Math.sin(yaw);
      winterFirs[variant].ornaments.forEach(([anchorX, anchorY, anchorZ], ornament) => {
        const size = height * (0.017 + 0.002 * ((ornament + tree) % 3));
        const tint = ornamentColors[(ornament + tree + index) % ornamentColors.length];
        addInstance(ornaments, ornamentIndex++, x + height * (cosine * anchorX + sine * anchorZ),
          base + height * anchorY - size * 0.62, z + height * (cosine * anchorZ - sine * anchorX),
          size, size * 1.05, size, tint);
      });
      const starSize = height * 0.053;
      addInstance(stars, tree, x, base + height * 1.028, z, starSize, starSize, starSize,
        0xffffff, 0.34 * Math.sin(yaw));
    }

    for (let tree = 0; tree < treeCount; tree++) {
      const side = tree % 2 ? 1 : -1;
      const depth = Math.floor(tree / 2);
      const distanceFromPath = 7.5 + depth * 7 + ((index + tree * 3) % 5) * 0.6;
      const frameOak = index===1 && tree===0;
      const treeZ = frameOak ? -2.05 : ((index * 3 + tree * 7) % 9) - 4;
      const clearance = archHalfDepth + Math.max(crownHalfWidth, crownHalfDepth);
      const nearArch = Math.abs(group.position.z + treeZ - RUNNER_CONFIG.previewGateZ) < clearance ||
        archSegments.some(archSegment => distanceAlongTrack(index, archSegment, treeZ) < clearance);
      const besidePennants = archIndex % 4 === 3 && Math.abs(treeZ) < clearance;
      const extent = besidePennants ? trackWidth / 2 + 5.95 : archHalfWidth;
      const safeDistance = nearArch ? Math.max(distanceFromPath, extent + crownHalfWidth) : distanceFromPath;
      const x = frameOak ? -6.68 : side * clearLandmarks(index, side, safeDistance, treeZ, 3.2);
      const z = bankPosition(x, treeZ);
      const height = frameOak ? 7.72 : 4.85 + ((index * 5 + tree * 3) % 7) * 0.44;
      // Bring the firs up to the path on alternating sides in winter.
      const slot = tree ^ (side === (index % 2 ? 1 : -1) ? 2 : 0);
      const instance = slot;
      if (slot >= winterBroadleafCount) addChristmasFir(slot - winterBroadleafCount, x, z, height);
      const tint = [0x6da468,0x679764,0x83a962,0x92ac5d][(index+tree)%4];
      addInstance(trunks, instance, x, height/2-.1, z, 1, height, 1, 0xffffff, tree*.75);
      for (let fork=0;fork<2;fork++) {
        const sign = fork===0 ? -side : side;
        const reach = frameOak && fork===0 ? 2.64 : 1.48+.19*Math.sin(index+tree+fork);
        const rise = height*(fork===0 ? .37 : .43);
        const start = height*(frameOak ? .54 : fork===0 ? .43 : .49);
        const yaw = frameOak ? -.12 : fork===0 ? .28 : -.35;
        const dx = sign*reach*Math.cos(yaw), dz = -sign*reach*Math.sin(yaw);
        addInstance(branches,instance*2+fork,x+dx*.5,start+rise*.5,z+dz*.5,
          1.45,Math.hypot(reach,rise),1.45,0xffffff,yaw,-sign*Math.atan2(reach,rise));
        addInstance(crowns,instance*3+fork,x+dx,start+rise+.45,z+dz,
          1.65,1.42,1.83,fork===0 ? tint : 0x609467,index*.83+tree+fork);
      }
      addInstance(crowns,instance*3+2,x,height+.74,z,2.52,1.91,2.29,
        depth===0 ? 0xb5c458 : 0x88af69,index*1.2+tree);
    }
    // Low crowns behind the trunks close the horizon without blocking the track.
    const thicket = new THREE.InstancedMesh(canopyGeometry, canopyMaterial, 12);
    thicket.receiveShadow = true;
    for (let k=0; k<thicket.count; k++) {
      const side = k%2 ? 1 : -1;
      const far = k < 6;
      const offset = (Math.floor(k/2)%3-1)*3.35;
      const distance = far ? 17 + (k+index)%4 : 9 + (index+k*5)%4;
      const x = side*clearLandmarks(index,side,distance,offset,2.1);
      const z = bankPosition(x,offset);
      const h = (far ? 3.2 : .95) + ((index*7+k*3)%9)*.13;
      const radius = far ? 3.9 : 1.95;
      addInstance(thicket,k,x,.12,z,radius,h,radius,
        far ? [0x528876,0x548963,0x548871][(index+k)%3] : [0x629548,0x47835b,0x7ba74d,0x559264][(k+index)%4],k+index*.8);
    }
    const { rocks, flowers } = createMeadow({
      index, halfWidth: trackWidth / 2, length: segmentLength, bankPosition,
      water: hasWaterGap, riverEdges, arch: archIndex !== -1, gateZ: RUNNER_CONFIG.previewGateZ,
      landmark, rockMaterial, leafMaterial
    });

    const palm = new THREE.Mesh(palmTrunkGeometry, barkMaterial);
    const palmSide = index % 2 ? 1 : -1;
    const palmHeight = 5.7 + index % 4 * 0.5;
    const palmOffset = ((index * 3) % 7) - 3;
    const palmX = palmSide * clearLandmarks(index, palmSide, archHalfWidth + 4.85 + index % 3 * 1.6, palmOffset, 3.6);
    const palmZ = bankPosition(palmX, palmOffset);
    addChristmasFir(firCount - 1, palmX, palmZ, palmHeight);
    ornaments.count = ornamentIndex;
    palm.scale.y = palmHeight;
    palm.position.set(palmX, palmHeight / 2 - 0.1, palmZ);
    palm.castShadow = true;

    const fronds = new THREE.InstancedMesh(frondGeometry, frondMaterial, 18);
    fronds.castShadow = true;
    fronds.receiveShadow = true;
    for (let leaf = 0; leaf < 8; leaf++) {
      const length = 2.7 + (leaf % 3) * 0.37;
      addInstance(fronds, leaf, palmX, palmHeight - 0.14, palmZ, length, length, length,
        jungleLeaves[(index + leaf) % jungleLeaves.length], leaf * Math.PI / 4 + index * 0.37);
    }
    for (const [fern, side] of [-1, 1].entries()) {
      const fernZ = ((index * 5 + fern * 3) % 9) - 4;
      const x = side * clearLandmarks(index, side, archHalfWidth + 1.45 + ((index + fern * 3) % 4) * 0.45, fernZ, 1.1);
      const z = bankPosition(x, fernZ);
      for (let leaf = 0; leaf < 5; leaf++) {
        const length = 0.77 + (leaf % 3) * 0.13;
        addInstance(fronds, 8 + fern * 5 + leaf, x, 0.03, z, length, length * 2, length,
          jungleLeaves[(leaf + fern) % jungleLeaves.length], leaf * Math.PI * 2 / 5 + index * 0.53);
      }
    }
    const summerScenery = new SceneryGroup();
    summerScenery.add(palm, fronds, flowers);
    seasonalScenery.push({ group, summerScenery, winterScenery,
      foliage: [foliageBatch(trunks, 1), foliageBatch(branches, 2), foliageBatch(crowns, 3), foliageBatch(thicket)],
      firs: [firTrunks, ...firCrowns].map(mesh => foliageBatch(mesh))
    });
    const evergreenScenery = new SceneryGroup();
    evergreenScenery.add(thicket, tufts, ...Object.values(trees));
    intactScenery.push(evergreenScenery, rocks);
    group.add(tiles, rocks, evergreenScenery, summerScenery, winterScenery);
    // Animals and animated landmarks are attached only after this step.
    for (const staticPart of [tiles, rocks, evergreenScenery, summerScenery, winterScenery, puddles]) {
      staticPart.traverse(freezeLocalMatrix);
    }

    if (archIndex !== -1) {
      const arch = createRunnerArch(archIndex % 4, trackWidth);
      landmarkSnow.push(arch.userData.snowLayer);
      intactScenery.push(arch);
      group.add(arch);
    }

    if (landmark) {
      const scenery = createRunnerScenery(landmark.kind, landmark.side);
      scenery.position.set(landmark.x * landmark.side, -0.1, 0);
      if (landmark.kind === 'tapirs') {
        scenery.position.z = 2.8;
        const kangaroo = createKangaroo(trackWidth / 2);
        group.userData.kangaroo = kangaroo;
        group.add(kangaroo.group);
        const winterAnimals = createWinterAnimals(landmark.side, landmark.x, trackWidth / 2);
        winterAnimals.position.set(scenery.position.x, -.1, 0);
        summerScenery.add(scenery);
        winterScenery.add(winterAnimals);
        winterScenery.userData.updateScenery = winterAnimals.userData.updateScenery;
        group.userData.penguins = winterAnimals;
      } else {
        batchSnowParts(scenery.userData.snowLayer);
        landmarkSnow.push(scenery.userData.snowLayer);
        if (scenery.userData.nightLantern) group.userData.nightLantern = scenery.userData.nightLantern;
        intactScenery.push(scenery);
        group.add(scenery);
      }
    }

    ruinSites.push({ segment: group, index, archIndex, landmark, hasWaterGap });
    return group;
  });

  const sceneryObstacles = [];
  let ruinedScenery;
  let ruined = false;

  const projection = new THREE.Matrix4(), lightProjection = new THREE.Matrix4(), local = new THREE.Matrix4();
  const view = new THREE.Frustum(), shadow = new THREE.Frustum();
  function cullFoliage(camera, sun) {
    if (ruined) return;
    const shadows = camera && sun?.castShadow;
    if (camera) {
      camera.updateMatrixWorld();
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (shadows) {
        sun.updateMatrixWorld();
        sun.target.updateMatrixWorld();
        sun.shadow.updateMatrices(sun);
        const light = sun.shadow.camera;
        lightProjection.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse);
      }
    }
    for (const { group, foliage, firs, winterScenery } of seasonalScenery) {
      if (camera && !group.visible) continue;
      // The segment matrix includes the slope and bend of the road.
      if (camera) view.setFromProjectionMatrix(local.multiplyMatrices(projection, group.matrix));
      if (shadows) shadow.setFromProjectionMatrix(local.multiplyMatrices(lightProjection, group.matrix));
      const count = winterScenery.visible ? winterBroadleafCount : treeCount;
      for (const update of foliage) update(camera && view, shadows && shadow, count);
      if (winterScenery.visible) for (const update of firs) update(camera && view, shadows && shadow);
    }
  }

  function setSnow(enabled) {
    snowCover.value = Number(enabled);
    tuftMaterial.visible = !enabled;
    for (const gap of waterGaps) gap.userData.bridgeSnow.visible = enabled;
    for (const layer of landmarkSnow) layer.visible = enabled;
    for (const { summerScenery, winterScenery } of seasonalScenery) {
      summerScenery.visible = !enabled && !ruined;
      winterScenery.visible = enabled && !ruined;
    }
    cullFoliage();
  }

  return {
    segments,
    waterGaps,
    waterGapHalfLength,
    sceneryObstacles,
    bridgeHalfWidth: bridgeWidth / 2,
    updateRiver(time) { riverTime.value = time; },
    updateRuinedScenery(time) {
      if (!ruinedScenery) return;
      for (const [index, scenery] of ruinedScenery.entries()) {
        const segment = ruinSites[index].segment;
        if (scenery.visible && segment.visible && segment.position.z > -100) {
          scenery.userData.updateScenery?.(time);
        }
      }
    },
    setRain(enabled) {
      for (const puddles of rainPuddles) puddles.visible = enabled;
    },
    cullFoliage,
    setSnow,
    setRuined(enabled) {
      if (ruined === enabled) return;
      ruined = enabled;
      if (ruined && !ruinedScenery) {
        ruinedScenery = ruinSites.map(({ segment, index, archIndex, landmark, hasWaterGap }) => {
          const { group, obstacles, fires } = createRuinedSection(index, archIndex, landmark, hasWaterGap);
          if (hasWaterGap) {
            const terrain = new THREE.Mesh(grassGeometry, ruinedSoilMaterial);
            terrain.position.y = -0.1;
            terrain.receiveShadow = true;
            group.add(terrain);
          }
          segment.add(group);
          segment.userData.ruinsFires = fires;
          for (const obstacle of obstacles) sceneryObstacles.push({ ...obstacle, segment });
          return group;
        });
      }
      for (const terrain of terrainTiles) terrain.material = ruined ? ruinedSoilMaterial : grassMaterial;
      for (const object of intactScenery) object.visible = !ruined;
      for (const object of ruinedScenery) object.visible = ruined;
      setSnow(Boolean(snowCover.value));
    }
  };
}
