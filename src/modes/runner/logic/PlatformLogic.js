import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { getRunnerTexture } from '../theme/materials.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { applyTrackOffset } from '../entities/TrackOffset.js';

const entryPositions = [-72, RUNNER_CONFIG.spawnZ - 9];
const obstacleClearance = 6;
const rampLength = 3.4;
const deckWidth = RUNNER_CONFIG.lanes[1] - RUNNER_CONFIG.lanes[0] - 0.14;
const plankThickness = 0.11;
const board = new THREE.BoxGeometry(1, 1, 1);
const deckStyles = [
  { length: 18, rise: 0.76, colors: [0xa3734d, 0xb58354, 0x936745] },
  { length: 23, rise: 1.02, colors: [0x93633e, 0xad7950, 0x815838] }
];

function surfaceHeight(style, distanceOnDeck) {
  return style.rise * Math.max(0, Math.min(1, distanceOnDeck / rampLength,
    (style.length - distanceOnDeck) / rampLength));
}

function buildDeck(style, plankMaterial, beamMaterial) {
  const mesh = new THREE.Group();
  const sections = [
    { start: 0, length: rampLength, slope: Math.atan2(style.rise, rampLength) },
    { start: rampLength, length: style.length - 2 * rampLength, slope: 0 },
    { start: style.length - rampLength, length: rampLength, slope: -Math.atan2(style.rise, rampLength) }
  ];
  const rows = sections.map(section => Math.ceil(section.length / 0.65));
  const planks = new THREE.InstancedMesh(board, plankMaterial, rows.reduce((total, count) => total + count, 0));
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  let plankIndex = 0;
  sections.forEach(({ start, length, slope }, section) => {
    const rowLength = length / rows[section];
    for (let row = 0; row < rows[section]; row++) {
      const distance = start + (row + 0.5) * rowLength;
      transform.position.set(0, surfaceHeight(style, distance) - plankThickness * Math.cos(slope) / 2,
        -distance - plankThickness * Math.sin(slope) / 2);
      transform.rotation.set(slope, 0, 0);
      transform.scale.set(deckWidth, plankThickness, (rowLength - 0.032) / Math.cos(slope));
      transform.updateMatrix();
      planks.setMatrixAt(plankIndex, transform.matrix);
      planks.setColorAt(plankIndex, color.setHex(style.colors[(row + section) % style.colors.length]));
      plankIndex++;
    }
  });
  planks.castShadow = true;
  planks.receiveShadow = true;
  mesh.add(planks);

  function beam(x, y, z, width, height, length, rotation = 0) {
    const support = new THREE.Mesh(board, beamMaterial);
    support.position.set(x, y, z);
    support.scale.set(width, height, length);
    support.rotation.x = rotation;
    support.castShadow = true;
    support.receiveShadow = true;
    mesh.add(support);
  }

  const side = deckWidth / 2 - 0.16;
  for (const x of [-side, side]) {
    for (const { start, length, slope } of sections) {
      const distance = start + length / 2;
      beam(x, surfaceHeight(style, distance) - 0.18, -distance,
        0.22, 0.20, length / Math.cos(slope), slope);
    }
    for (let distance = rampLength; distance <= style.length - rampLength + 0.01; distance += 2.8) {
      beam(x, (style.rise - 0.1) / 2, -distance, 0.25, style.rise + 0.1, 0.29);
    }
  }
  mesh.visible = false;
  return { mesh, planks };
}

export function createPlatformLogic(scene) {
  const wood = getRunnerTexture('wood');
  const plankMaterial = new THREE.MeshLambertMaterial({ map: wood });
  const beamMaterial = new THREE.MeshLambertMaterial({ map: wood, color: 0x6e4a31 });
  const metal = RUNNER_THEME.tunnel.platform;
  const tunnelPlank = new THREE.MeshPhongMaterial({
    color: metal.plate, specular: metal.shine, shininess: 72, map: getRunnerTexture('treadPlate')
  });
  const tunnelBeam = new THREE.MeshPhongMaterial({
    color: metal.support, specular: metal.shine, shininess: 48
  });
  const decks = deckStyles.map(style => {
    const { mesh, planks } = buildDeck(style, plankMaterial, beamMaterial);
    scene.add(mesh);
    return { style, mesh, planks, woodColors: planks.instanceColor };
  });
  let remaining = 0;
  let disabled = false;

  function inDeckRange(z, deck, margin = 0) {
    const front = deck.mesh.position.z;
    return z <= front + margin && z >= front - deck.style.length - margin;
  }

  function findDeck(z, x) {
    return decks.find(candidate => candidate.mesh.visible &&
      Math.abs(candidate.mesh.position.x - x) <= deckWidth / 2 && inDeckRange(z, candidate));
  }

  function canPlaceDeck(style, z, x, obstacles) {
    const farEnd = z - style.length;
    return obstacles.every(({ mesh, hz }) =>
      mesh.position.x !== x || mesh.position.z - hz > z + obstacleClearance ||
      mesh.position.z + hz < farEnd - obstacleClearance
    ) && decks.every(({ mesh, style: otherStyle }) =>
      !mesh.visible || mesh.position.z - otherStyle.length > z + obstacleClearance ||
      mesh.position.z < farEnd - obstacleClearance
    );
  }

  return {
    setUnderwater(underwater, ruined = false) {
      disabled = ruined;
      for (const { mesh, planks, woodColors } of decks) {
        if (disabled) mesh.visible = false;
        planks.instanceColor = underwater ? null : woodColors;
        for (const part of mesh.children) {
          if (part === planks) part.material = underwater ? tunnelPlank : plankMaterial;
          else part.material = underwater ? tunnelBeam : beamMaterial;
        }
      }
    },
    reset() {
      decks.forEach(({ mesh }) => { mesh.visible = false; });
      remaining = 8 + Math.random() * 18;
    },

    blocksObstacleAt(z, x) {
      return decks.some(deck =>
        deck.mesh.visible && deck.mesh.position.x === x && inDeckRange(z, deck, obstacleClearance));
    },

    getGroundHeight(z, x) {
      const deck = findDeck(z, x);
      return deck ? surfaceHeight(deck.style, deck.mesh.position.z - z) : 0;
    },

    getDeckCenter(z, x) {
      return findDeck(z, x)?.mesh.position.x;
    },

    keepFallBesideDeck(x, laneX, frontZ, backZ, halfWidth) {
      for (const { mesh, style } of decks) {
        if (!mesh.visible || frontZ > mesh.position.z || backZ < mesh.position.z - style.length) continue;
        const clearance = deckWidth / 2 + halfWidth;
        if (Math.abs(x - mesh.position.x) >= clearance) continue;
        const side = Math.sign(laneX - mesh.position.x);
        x = mesh.position.x + side * clearance;
      }
      return x;
    },

    update(distance, obstacles, blocksSpawnBetween, heightAt, offsetAt) {
      if (disabled) return;
      for (const deck of decks) {
        if (!deck.mesh.visible) continue;
        deck.mesh.position.z += distance;
        deck.mesh.position.y = heightAt(deck.mesh.position.z);
        applyTrackOffset(deck.mesh, offsetAt);
        if (deck.mesh.position.z - deck.style.length > RUNNER_CONFIG.despawnZ) deck.mesh.visible = false;
      }

      remaining -= distance;
      if (remaining > 0) return;
      for (const z of entryPositions) {
        const available = decks.filter(({ mesh, style }) =>
          !mesh.visible && !blocksSpawnBetween(z - style.length - obstacleClearance, z + obstacleClearance)).flatMap(deck =>
          RUNNER_CONFIG.lanes.filter(x => canPlaceDeck(deck.style, z, x, obstacles)).map(x => ({ deck, x }))
        );
        if (!available.length) continue;
        const { deck, x } = available[Math.floor(Math.random() * available.length)];
        deck.mesh.position.set(x, heightAt(z), z);
        applyTrackOffset(deck.mesh, offsetAt);
        deck.mesh.visible = true;
        remaining = 72 + Math.random() * 53;
        return;
      }
      remaining = 7 + Math.random() * 5;
    }
  };
}
