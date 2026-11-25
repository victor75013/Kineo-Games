/* Procedural scenery recycled with each section of the runner track. */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { getRunnerTexture } from '../theme/materials.js';
import { createRunnerArch } from './RunnerArch.js';
import { createRunnerScenery } from './RunnerScenery.js';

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
  // Clear the widest arch (the timber crossbeam) with room for its silhouette.
  const archHalfWidth = trackWidth / 2 + 2.25;
  const archHalfDepth = 1.2;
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

  const floorGeometry = new THREE.BoxGeometry(trackWidth, trackHeight, segmentLength);
  const terrainWidth = 216;
  const grassGeometry = new THREE.PlaneGeometry(terrainWidth, segmentLength);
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
  const tuftGeometry = createGrassTuftGeometry();
  const tuftsPerJoint = 7;
  const trunkGeometry = new THREE.CylinderGeometry(0.16, 0.42, 1, 9, 4);
  const branchGeometry = new THREE.CylinderGeometry(0.07, 0.17, 1, 7);
  const canopyGeometry = createCanopyGeometry();
  const rockGeometry = new THREE.IcosahedronGeometry(1, 0);
  const palmTrunkGeometry = new THREE.CylinderGeometry(0.13, 0.25, 1, 7);
  const frondGeometry = createPalmFrondGeometry();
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

    const floor = new THREE.Mesh(floorGeometry, mortarMaterial);
    floor.position.y = -trackHeight / 2 - 0.035;
    floor.receiveShadow = true;
    const terrain = new THREE.Mesh(grassGeometry, grassMaterial);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.1;
    terrain.receiveShadow = true;

    const tiles = new THREE.InstancedMesh(tileGeometry, pavingMaterial, tileRows * lanes.length);
    tiles.receiveShadow = true;
    for (let row = 0; row < tileRows; row++) {
      const z = (row + 0.5) * tileLength - segmentLength / 2;
      for (let column = 0; column < lanes.length; column++) {
        const left = laneEdges[column];
        const right = laneEdges[column + 1];
        const tint = paving[(index * 11 + row * 7 + column * 3 + row * column) % paving.length];
        const yaw = (index + row + column) % 2 * Math.PI;
        addInstance(tiles, row * lanes.length + column, (left + right) / 2, -0.055, z,
          right - left - 0.035, 1, tileLength - 0.018, tint, yaw);
      }
    }

    const tufts = new THREE.InstancedMesh(tuftGeometry, tuftMaterial, joints.length * tuftsPerJoint);
    tufts.receiveShadow = true;
    joints.forEach((joint, jointIndex) => {
      const strip = new THREE.Mesh(jointGeometries[jointIndex], grassMaterial);
      strip.position.set(joint, -0.028, 0);
      strip.receiveShadow = true;
      group.add(strip);
      for (let tuft = 0; tuft < tuftsPerJoint; tuft++) {
        const variation = (tuft * 7 + index * 11 + jointIndex * 3) % 9;
        const z = ((tuft + 0.2 + variation * 0.065) / tuftsPerJoint - 0.5) * segmentLength;
        const size = 0.38 + variation * 0.04;
        const tint = leaves[(tuft + index + jointIndex) % leaves.length];
        addInstance(tufts, jointIndex * tuftsPerJoint + tuft, joint + (variation - 4) * 0.004, -0.028, z,
          size, size, size, tint, variation * 0.7);
      }
    });

    const treeCount = 8;
    const trunks = new THREE.InstancedMesh(trunkGeometry, barkMaterial, treeCount);
    const branches = new THREE.InstancedMesh(branchGeometry, barkMaterial, treeCount * 2);
    const crowns = new THREE.InstancedMesh(canopyGeometry, canopyMaterial, treeCount * 3);
    trunks.castShadow = true;
    branches.castShadow = true;
    crowns.castShadow = true;
    trunks.receiveShadow = true;
    branches.receiveShadow = true;
    crowns.receiveShadow = true;
    for (let tree = 0; tree < treeCount; tree++) {
      const side = tree % 2 ? 1 : -1;
      const depth = Math.floor(tree / 2);
      const distanceFromPath = 7.5 + depth * 7 + ((index + tree * 3) % 5) * 0.6;
      const z = ((index * 3 + tree * 7) % 9) - 4;
      const nearArch = archSegments.some(archSegment =>
        distanceAlongTrack(index, archSegment, z) < archHalfDepth + Math.max(crownHalfWidth, crownHalfDepth));
      const safeDistance = nearArch ? Math.max(distanceFromPath, archHalfWidth + crownHalfWidth) : distanceFromPath;
      const x = side * clearLandmarks(index, side, safeDistance, z, 3.2);
      const height = 4.5 + ((index * 7 + tree * 3) % 7) * 0.55;
      const treeTint = (index + tree) % leaves.length;
      addInstance(trunks, tree, x, height / 2 - 0.1, z, 1, height, 1, 0xffffff, tree * 0.75);
      addInstance(branches, tree * 2, x - side * 0.47, height * 0.71, z + 0.16,
        1.2, height * 0.40, 1.2, 0xffffff, 0.2, side * 0.5);
      addInstance(branches, tree * 2 + 1, x + side * 0.66, height * 0.77, z - 0.20,
        1.25, height * 0.43, 1.25, 0xffffff, -0.38, -side * 0.54);
      addInstance(crowns, tree * 3, x, height, z, crownHalfWidth, 2.2, crownHalfDepth, leaves[treeTint], tree * 0.62);
      addInstance(crowns, tree * 3 + 1, x + side * 1.15, height + 0.9, z + 0.42,
        2.05, 1.75, 2.05, leaves[(treeTint + 1) % leaves.length], index * 0.78);
      addInstance(crowns, tree * 3 + 2, x - side * 0.65, height + 1.15, z - 0.45,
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
      const z = ((index * 7 + patch * 3) % 19) * 0.5 - 4.5;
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
    const palmZ = ((index * 3) % 7) - 3;
    const palmX = palmSide * clearLandmarks(index, palmSide, archHalfWidth + 4.85 + index % 3 * 1.6, palmZ, 3.6);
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
      const z = ((index * 5 + fern * 3) % 9) - 4;
      const x = side * clearLandmarks(index, side, archHalfWidth + 1.45 + ((index + fern * 3) % 4) * 0.45, z, 1.1);
      for (let leaf = 0; leaf < 5; leaf++) {
        const length = 0.77 + (leaf % 3) * 0.13;
        addInstance(fronds, 8 + fern * 5 + leaf, x, 0.03, z, length, length * 2, length,
          jungleLeaves[(leaf + fern) % jungleLeaves.length], leaf * Math.PI * 2 / 5 + index * 0.53);
      }
    }
    group.add(terrain, floor, tiles, trunks, branches, crowns, rocks, bushes, tufts, palm, fronds);

    if (archIndex !== -1) {
      group.add(createRunnerArch(archIndex % 4, trackWidth));
    }

    const landmark = landmarks.find(item => item.section === index);
    if (landmark) {
      const scenery = createRunnerScenery(landmark.kind, landmark.side);
      scenery.position.set(landmark.x * landmark.side, -0.1, 0);
      group.add(scenery);
    }

    return group;
  });
  return {
    segments,
    setSnow(enabled) {
      grassMaterial.color.setHex(enabled ? 0xe4e9ed : grass);
      snowCover.value = Number(enabled);
    }
  };
}
