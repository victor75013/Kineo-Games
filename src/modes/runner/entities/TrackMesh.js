/* Procedural scenery recycled with each section of the runner track. */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { getRunnerTexture } from '../theme/materials.js';
import { createRunnerArch } from './RunnerArch.js';
import { createKangaroo, createRunnerScenery, createWinterAnimals } from './RunnerScenery.js';

function createFlagstoneGeometry() {
  const outline = new THREE.Shape();
  outline.moveTo(0.10, 0.03);
  outline.lineTo(0.87, 0.045);
  outline.lineTo(0.97, 0.15);
  outline.lineTo(0.95, 0.82);
  outline.lineTo(0.88, 0.96);
  outline.lineTo(0.14, 0.95);
  outline.lineTo(0.035, 0.85);
  outline.lineTo(0.048, 0.16);
  outline.closePath();

  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth: 0.045, bevelSize: 0.022, bevelThickness: 0.018, bevelSegments: 1
  });
  geometry.translate(-0.5, -0.5, 0);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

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

function createCanopyGeometry() {
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const points = geometry.getAttribute('position');
  const shades = [];
  for (let index = 0; index < points.count; index++) {
    const x = points.getX(index);
    const y = points.getY(index);
    const z = points.getZ(index);
    const form = 0.92 + 0.08 * Math.sin(x * 8 + y * 6) * Math.cos(z * 9);
    const light = 0.93 + y * 0.07 + Math.sin(x * 7 - z * 5) * 0.035;
    points.setXYZ(index, x * form, y * form, z * form);
    shades.push(light, light, light);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  // Keep the smooth normals of the original sphere across the canopy lobes.
  return geometry;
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
  const grassUrl = new URL('../../../../assets/art/runner-grass.jpg', import.meta.url);
  const grassTexture = textureLoader.load(grassUrl.href);
  grassTexture.wrapS = grassTexture.wrapT = THREE.MirroredRepeatWrapping;
  grassTexture.repeat.set(42, 2);
  grassTexture.anisotropy = 8;
  const grassMaterial = new THREE.MeshLambertMaterial({ color: grass, map: grassTexture });
  const barkMaterial = new THREE.MeshLambertMaterial({ color: bark, map: getRunnerTexture('bark') });
  const canopyUrl = new URL('../../../../assets/art/runner-canopy.jpg', import.meta.url);
  const canopyTexture = textureLoader.load(canopyUrl.href);
  canopyTexture.wrapS = THREE.RepeatWrapping;
  canopyTexture.wrapT = THREE.MirroredRepeatWrapping;
  canopyTexture.repeat.set(2, 1.5);
  canopyTexture.anisotropy = 4;
  const canopyMaterial = new THREE.MeshLambertMaterial({ map: canopyTexture, vertexColors: true });
  const snowCover = { value: 0 };
  canopyMaterial.onBeforeCompile = shader => {
    shader.uniforms.snowCover = snowCover;
    shader.vertexShader = 'varying float runnerCanopyHeight;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nrunnerCanopyHeight = position.y;'
    );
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
  const pavingMaterial = new THREE.MeshLambertMaterial({ map: sandstone });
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
    color: 0x267d9e, emissive: 0x05202b, shininess: 90, transparent: true, opacity: 0.69, depthWrite: false
  });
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
    shader.vertexShader = 'varying vec2 riverPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nriverPosition = position.xz;'
    );
    shader.fragmentShader = 'varying vec2 riverPosition;\nuniform float riverTime;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float drift = riverPosition.x - riverTime * 1.3;
        float waves = sin(riverPosition.y * 11.0 + sin(drift * 1.4) * 1.8);
        float crossWave = sin(riverPosition.y * 7.1 + drift * 2.7);
        float ripples = sin(riverPosition.y * 24.0 - drift * 0.8 + crossWave);
        float glint = smoothstep(0.65, 1.3, 0.72 * waves + 0.38 * crossWave + 0.24 * ripples);
        float current = 0.5 + 0.5 * sin(drift * 0.8 + riverPosition.y * 2.4);
        diffuseColor.rgb *= 0.78 + 0.28 * current + waves * 0.09 + ripples * 0.04;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.58, 0.83, 0.88), glint * 0.39);
      `);
  };
  const bankWall = new THREE.BoxGeometry(trackWidth, 0.54, 0.12);
  const riverBankMaterial = material(0x665343);
  coverGroundWithSnow(riverBankMaterial, 0.77);
  const riverBedMaterial = material(0x24404a);
  const bridgeWidth = (lanes[1] - lanes[0]) * 0.86;
  const bridgeBoard = new THREE.BoxGeometry(bridgeWidth, 0.14, 0.36);
  const bridgeBeam = new THREE.BoxGeometry(0.16, 0.24, waterGapHalfLength * 2 + 0.52);
  const bridgeWood = new THREE.MeshLambertMaterial({ map: getRunnerTexture('wood'), color: 0xc2905b });
  const fishBody = new THREE.IcosahedronGeometry(1, 1);
  const fishTail = new THREE.ConeGeometry(1, 1, 3);
  const fishColors = [0xffb16f, 0xd7e1c9, 0x99bccc].map(material);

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
  riverTerrain.push([riverStrip(x => riverEdges(x).map(z => [z, waterLevel])), waterMaterial]);
  riverTerrain.push([riverStrip(x => riverEdges(x).map(z => [z, waterLevel - 0.47])), riverBedMaterial]);
  const waterGaps = [];
  const tileGeometry = createFlagstoneGeometry();
  const tileRows = 10;
  const tileLength = segmentLength / tileRows;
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
  const canopyGeometry = createCanopyGeometry();
  const rockGeometry = new THREE.IcosahedronGeometry(1, 0);
  const palmTrunkGeometry = new THREE.CylinderGeometry(0.13, 0.25, 1, 7);
  const frondGeometry = createPalmFrondGeometry();
  const firGeometry = new THREE.ConeGeometry(1, 1, 12);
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
  const starGeometry = new THREE.ExtrudeGeometry(starOutline, { depth: 0.24, bevelEnabled: false });
  const firMaterial = material(0xffffff);
  const decorationMaterial = new THREE.MeshBasicMaterial();
  const ornamentColors = [0xff575f, 0xffce64, 0x70dfff, 0xffeee0];
  const firTiers = [
    { height: 0.46, center: 0.34, radius: 0.29, tint: 0x245747 },
    { height: 0.43, center: 0.55, radius: 0.23, tint: 0x2e6450 },
    { height: 0.49, center: 0.75, radius: 0.17, tint: 0x39745c }
  ];
  const seasonalScenery = [];
  const landmarkSnow = [];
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
    const group = new THREE.Group();
    group.position.z = segmentLength - index * segmentLength;

    const hasWaterGap = index % 7 === 6;
    const bankOffset = waterGapHalfLength + bankLength / 2;
    for (const z of hasWaterGap ? [-bankOffset, bankOffset] : [0]) {
      const floor = new THREE.Mesh(hasWaterGap ? bankFloor : floorGeometry, mortarMaterial);
      floor.position.set(0, -trackHeight / 2 - 0.035, z);
      floor.receiveShadow = true;
      group.add(floor);
    }
    if (hasWaterGap) {
      waterGaps.push(group);
      for (const [geometry, surface] of riverTerrain) {
        const mesh = new THREE.Mesh(geometry, surface);
        mesh.receiveShadow = true;
        group.add(mesh);
      }
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(bankWall, mortarMaterial);
        wall.position.set(0, -0.305, side * (waterGapHalfLength + 0.06));
        wall.receiveShadow = true;
        group.add(wall);
      }

      const bridge = new THREE.Group();
      for (let board = -6; board <= 6; board++) {
        const plank = new THREE.Mesh(bridgeBoard, bridgeWood);
        plank.position.set(0, -0.105, board * 0.36);
        plank.castShadow = true;
        plank.receiveShadow = true;
        bridge.add(plank);
      }
      for (const side of [-1, 1]) {
        const beam = new THREE.Mesh(bridgeBeam, barkMaterial);
        beam.position.set(side * bridgeWidth * 0.39, -0.29, 0);
        bridge.add(beam);
      }
      bridge.visible = false;
      group.userData.bridge = bridge;
      group.add(bridge);

      const pebbles = new THREE.InstancedMesh(rockGeometry, firMaterial, 64);
      for (let pebble = 0; pebble < 64; pebble++) {
        const side = pebble % 2 ? 1 : -1;
        const x = side * (trackWidth / 2 + 0.45 + (pebble * 23 % 67) * 0.55);
        const bankSide = pebble % 4 < 2 ? -1 : 1;
        const edge = riverEdges(x)[bankSide < 0 ? 0 : 1];
        const shoreWidth = Math.min(0.52, (Math.abs(x) - trackWidth / 2) * 0.2);
        const size = 0.09 + (pebble * 7 % 13) * 0.013;
        addInstance(pebbles, pebble, x, -0.1, edge + bankSide * (shoreWidth + size * 0.35),
          size, size * 0.64, size * 0.82, [0x817d72, 0xa39b8d, 0x666c68][pebble % 3], pebble);
      }
      pebbles.receiveShadow = true;
      group.add(pebbles);

      const school = new THREE.Group();
      const fish = Array.from({ length: 8 }, (_, fishIndex) => {
        const swimmer = new THREE.Group();
        const body = new THREE.Mesh(fishBody, fishColors[fishIndex % fishColors.length]);
        body.scale.set(0.23, 0.095, 0.105);
        const tail = new THREE.Mesh(fishTail, body.material);
        tail.rotation.z = -Math.PI / 2;
        tail.scale.set(0.095, 0.16, 0.06);
        tail.position.x = -0.25;
        swimmer.add(body, tail);
        school.add(swimmer);
        return { swimmer, tail };
      });
      school.userData.updateScenery = time => {
        fish.forEach(({ swimmer, tail }, fishIndex) => {
          const phase = time * (0.75 + fishIndex % 3 * 0.15) + fishIndex * 2.1 + index;
          const x = (fishIndex - 3.5) * 2.65 + Math.sin(phase) * 1.65;
          const [near, far] = riverEdges(x);
          swimmer.position.set(x, waterLevel - 0.16 - fishIndex % 3 * 0.04,
            (near + far) / 2 + Math.sin(phase * 1.7) * 0.63);
          const dx = Math.cos(phase) * 1.65;
          const dz = Math.cos(phase * 1.7) * 1.07;
          swimmer.rotation.y = Math.atan2(-dz, dx);
          tail.rotation.y = Math.sin(time * 13 + fishIndex) * 0.4;
        });
      };
      school.userData.updateScenery(0);
      group.add(school);
    } else {
      const terrain = new THREE.Mesh(grassGeometry, grassMaterial);
      terrain.position.y = -0.1;
      terrain.receiveShadow = true;
      group.add(terrain);
    }

    function bankPosition(x, z) {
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

    const tiles = new THREE.InstancedMesh(tileGeometry, pavingMaterial,
      (hasWaterGap ? 2 * Math.round(bankLength / tileLength) : tileRows) * lanes.length);
    tiles.receiveShadow = true;
    let tileIndex = 0;
    for (let row = 0; row < tileRows; row++) {
      const z = (row + 0.5) * tileLength - segmentLength / 2;
      if (hasWaterGap && Math.abs(z) < waterGapHalfLength) continue;
      for (let column = 0; column < lanes.length; column++) {
        const left = laneEdges[column];
        const right = laneEdges[column + 1];
        const tint = paving[(index * 11 + row * 7 + column * 3 + row * column) % paving.length];
        const yaw = (index + row + column) % 2 * Math.PI;
        addInstance(tiles, tileIndex++, (left + right) / 2, -0.055, z,
          right - left - 0.035, 1, tileLength - 0.018, tint, yaw);
      }
    }

    const tufts = new THREE.InstancedMesh(tuftGeometry, tuftMaterial, joints.length * tuftsPerJoint);
    tufts.receiveShadow = true;
    joints.forEach((joint, jointIndex) => {
      for (const z of hasWaterGap ? [-bankOffset, bankOffset] : [0]) {
        const strip = new THREE.Mesh(hasWaterGap ? bankJoints[jointIndex] : jointGeometries[jointIndex], grassMaterial);
        strip.position.set(joint, -0.028, z);
        strip.receiveShadow = true;
        group.add(strip);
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

    const treeCount = 8;
    const winterBroadleafCount = 2;
    function createBroadleafMeshes(count) {
      const trunks = new THREE.InstancedMesh(trunkGeometry, barkMaterial, count);
      const branches = new THREE.InstancedMesh(branchGeometry, barkMaterial, count * 2);
      const crowns = new THREE.InstancedMesh(canopyGeometry, canopyMaterial, count * 3);
      for (const mesh of [trunks, branches, crowns]) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      return { trunks, branches, crowns };
    }
    const yearRoundTrees = createBroadleafMeshes(winterBroadleafCount);
    const summerTrees = createBroadleafMeshes(treeCount - winterBroadleafCount);
    const firCount = treeCount - winterBroadleafCount + 1;
    const tierCount = firCount * firTiers.length;
    const firTrunks = new THREE.InstancedMesh(trunkGeometry, barkMaterial, firCount);
    const firBranches = new THREE.InstancedMesh(firGeometry, firMaterial, tierCount);
    const firSnow = new THREE.InstancedMesh(firGeometry, firMaterial, tierCount);
    const ornaments = new THREE.InstancedMesh(ornamentGeometry, decorationMaterial, tierCount * ornamentColors.length);
    const stars = new THREE.InstancedMesh(starGeometry, decorationMaterial, firCount);
    const winterScenery = new THREE.Group();
    winterScenery.add(firTrunks, firBranches, firSnow, ornaments, stars);
    winterScenery.visible = false;
    firTrunks.castShadow = true;
    firBranches.castShadow = true;

    function addChristmasFir(tree, x, z, height) {
      const yaw = index * 0.65 + tree * 1.8;
      addInstance(firTrunks, tree, x, height * 0.09 - 0.1, z, 0.85, height * 0.18, 0.85, 0xffffff);
      firTiers.forEach((tier, level) => {
        const tierIndex = tree * firTiers.length + level;
        const width = height * tier.radius;
        const length = height * tier.height;
        const y = height * tier.center;
        addInstance(firBranches, tierIndex, x, y, z, width, length, width, tier.tint, yaw);
        addInstance(firSnow, tierIndex, x, y + length * 0.25, z,
          width * 0.53, length * 0.51, width * 0.53, 0xe3eff5, yaw);
        ornamentColors.forEach((_, ornament) => {
          const angle = yaw + level * 0.8 + ornament * Math.PI / 2;
          const radius = width * 0.76;
          const size = height * 0.022;
          const tint = ornamentColors[(ornament + level + tree) % ornamentColors.length];
          addInstance(ornaments, tierIndex * ornamentColors.length + ornament,
            x + Math.cos(angle) * radius, y - length * 0.27, z + Math.sin(angle) * radius,
            size, size, size, tint);
        });
      });
      const starSize = height * 0.064;
      addInstance(stars, tree, x, height * 1.025, z, starSize, starSize, starSize, 0xffd768);
    }

    for (let tree = 0; tree < treeCount; tree++) {
      const side = tree % 2 ? 1 : -1;
      const depth = Math.floor(tree / 2);
      const distanceFromPath = 7.5 + depth * 7 + ((index + tree * 3) % 5) * 0.6;
      const treeZ = ((index * 3 + tree * 7) % 9) - 4;
      const clearance = archHalfDepth + Math.max(crownHalfWidth, crownHalfDepth);
      const nearArch = Math.abs(group.position.z + treeZ - RUNNER_CONFIG.previewGateZ) < clearance ||
        archSegments.some(archSegment => distanceAlongTrack(index, archSegment, treeZ) < clearance);
      const besidePennants = archIndex % 4 === 3 && Math.abs(treeZ) < clearance;
      const extent = besidePennants ? trackWidth / 2 + 5.95 : archHalfWidth;
      const safeDistance = nearArch ? Math.max(distanceFromPath, extent + crownHalfWidth) : distanceFromPath;
      const x = side * clearLandmarks(index, side, safeDistance, treeZ, 3.2);
      const z = bankPosition(x, treeZ);
      const height = 4.5 + ((index * 7 + tree * 3) % 7) * 0.55;
      // Alternate which row keeps its broadleaf trees through winter.
      const slot = tree ^ (index % 2 ? 2 : 0);
      const yearRound = slot < winterBroadleafCount;
      const { trunks, branches, crowns } = yearRound ? yearRoundTrees : summerTrees;
      const instance = yearRound ? slot : slot - winterBroadleafCount;
      if (!yearRound) addChristmasFir(instance, x, z, height);
      const treeTint = (index + tree) % leaves.length;
      addInstance(trunks, instance, x, height / 2 - 0.1, z, 1, height, 1, 0xffffff, tree * 0.75);
      addInstance(branches, instance * 2, x - side * 0.47, height * 0.71, z + 0.16,
        1.2, height * 0.40, 1.2, 0xffffff, 0.2, side * 0.5);
      addInstance(branches, instance * 2 + 1, x + side * 0.66, height * 0.77, z - 0.20,
        1.25, height * 0.43, 1.25, 0xffffff, -0.38, -side * 0.54);
      addInstance(crowns, instance * 3, x, height, z, crownHalfWidth, 2.2, crownHalfDepth, leaves[treeTint], tree * 0.62);
      addInstance(crowns, instance * 3 + 1, x + side * 1.15, height + 0.9, z + 0.42,
        2.05, 1.75, 2.05, leaves[(treeTint + 1) % leaves.length], index * 0.78);
      addInstance(crowns, instance * 3 + 2, x - side * 0.65, height + 1.15, z - 0.45,
        1.62, 1.39, 1.65, leaves[treeTint], index * 0.48);
    }
    const rocks = new THREE.InstancedMesh(rockGeometry, pavingMaterial, 4);
    const bushes = new THREE.InstancedMesh(canopyGeometry, canopyMaterial, 16);
    rocks.receiveShadow = true;
    bushes.receiveShadow = true;
    rocks.castShadow = true;
    bushes.castShadow = true;
    let rockIndex = 0;
    let bushIndex = 0;
    for (let patch = 0; patch < 12; patch++) {
      const side = patch % 2 ? 1 : -1;
      const size = 0.3 + ((index * 3 + patch * 7) % 7) * 0.07;
      const x = side * (trackWidth / 2 + 0.76 + ((index + patch * 5) % 11) * 0.24);
      const z = bankPosition(x, ((index * 7 + patch * 3) % 19) * 0.5 - 4.5);
      const yaw = index * 0.9 + patch * 0.72;
      if (patch % 3 === 0) {
        const rockTint = [0xaaa99c, 0x94968c, 0xb2a085][(index + rockIndex) % 3];
        addInstance(rocks, rockIndex++, x, size * 0.14, z,
          size, size * (0.46 + patch % 5 * 0.055), size * 0.78, rockTint, yaw, side * 0.1);
      } else {
        const bushTint = jungleLeaves[(index + patch) % jungleLeaves.length];
        addInstance(bushes, bushIndex++, x, size * 0.22, z,
          size, size * 0.66, size * 0.78, bushTint, yaw);
        addInstance(bushes, bushIndex++, x + side * size * 0.52, size * 0.12, z + size * 0.4,
          size * 0.63, size * 0.5, size * 0.63, bushTint, yaw + 0.65);
      }
    }
    const palm = new THREE.Mesh(palmTrunkGeometry, barkMaterial);
    const palmSide = index % 2 ? 1 : -1;
    const palmHeight = 5.7 + index % 4 * 0.5;
    const palmOffset = ((index * 3) % 7) - 3;
    const palmX = palmSide * clearLandmarks(index, palmSide, archHalfWidth + 4.85 + index % 3 * 1.6, palmOffset, 3.6);
    const palmZ = bankPosition(palmX, palmOffset);
    addChristmasFir(firCount - 1, palmX, palmZ, palmHeight);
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
    const summerScenery = new THREE.Group();
    summerScenery.add(...Object.values(summerTrees), palm, fronds);
    seasonalScenery.push({ summerScenery, winterScenery });
    group.add(tiles, rocks, bushes, tufts, ...Object.values(yearRoundTrees), summerScenery, winterScenery);

    if (archIndex !== -1) {
      const arch = createRunnerArch(archIndex % 4, trackWidth);
      landmarkSnow.push(arch.userData.snowLayer);
      group.add(arch);
    }

    const landmark = landmarks.find(item => item.section === index);
    if (landmark) {
      const scenery = createRunnerScenery(landmark.kind, landmark.side);
      scenery.position.set(landmark.x * landmark.side, -0.1, 0);
      if (landmark.kind === 'tapirs') {
        const kangaroo = createKangaroo(trackWidth / 2);
        group.userData.kangaroo = kangaroo;
        group.add(kangaroo.group);
        const winterAnimals = createWinterAnimals(landmark.side, landmark.x, trackWidth / 2);
        winterAnimals.position.copy(scenery.position);
        summerScenery.add(scenery);
        winterScenery.add(winterAnimals);
        winterScenery.userData.updateScenery = winterAnimals.userData.updateScenery;
        group.userData.penguins = winterAnimals;
      } else {
        landmarkSnow.push(scenery.userData.snowLayer);
        if (scenery.userData.nightLantern) group.userData.nightLantern = scenery.userData.nightLantern;
        group.add(scenery);
      }
    }

    return group;
  });
  return {
    segments,
    waterGaps,
    waterGapHalfLength,
    bridgeHalfWidth: bridgeWidth / 2,
    updateRiver(time) { riverTime.value = time; },
    setRain(enabled) {
      for (const puddles of rainPuddles) puddles.visible = enabled;
    },
    setSnow(enabled) {
      snowCover.value = Number(enabled);
      tuftMaterial.visible = !enabled;
      for (const layer of landmarkSnow) layer.visible = enabled;
      for (const { summerScenery, winterScenery } of seasonalScenery) {
        summerScenery.visible = !enabled;
        winterScenery.visible = enabled;
      }
    }
  };
}
