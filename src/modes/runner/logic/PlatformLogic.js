import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { getRunnerTexture } from '../theme/materials.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { applyTrackOffset } from '../entities/TrackOffset.js';
import { facets } from '../entities/SceneryGeometry.js';

const entryPositions = [-72, RUNNER_CONFIG.spawnZ - 9];
const obstacleClearance = 6;
const rampLength = 3.4;
const deckWidth = RUNNER_CONFIG.lanes[1] - RUNNER_CONFIG.lanes[0] - 0.14;
const plankThickness = 0.11;
const board = new THREE.BoxGeometry(1, 1, 1);
const lump = new THREE.DodecahedronGeometry(0.5, 0);
const icicle = new THREE.ConeGeometry(0.5, 1, 6);
const disc = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
// Same snow and ice as the snow obstacles and the igloo.
const drift = [0xf2f8ff, 0xe2eef6, 0xcfe0ec, 0xb3cbdc];
const frost = [0xe2f6f7, 0xc2e8ec];
const deckStyles = [
  { length: 18, rise: 0.76, colors: [0xa3734d, 0xb58354, 0x936745] },
  { length: 23, rise: 1.02, colors: [0x93633e, 0xad7950, 0x815838] }
];

function surfaceHeight(style, distanceOnDeck) {
  return style.rise * Math.max(0, Math.min(1, distanceOnDeck / rampLength,
    (style.length - distanceOnDeck) / rampLength));
}

function deckSections(style) {
  return [
    { start: 0, length: rampLength, slope: Math.atan2(style.rise, rampLength) },
    { start: rampLength, length: style.length - 2 * rampLength, slope: 0 },
    { start: style.length - rampLength, length: rampLength, slope: -Math.atan2(style.rise, rampLength) }
  ];
}

// Snow on the planks, drifts along the edges, icicles under the stringers.
function buildSnowCover(style) {
  const sections = deckSections(style);
  const flatEnd = style.length - rampLength;
  return facets(add => {
    sections.forEach(({ start, length, slope }) => {
      const distance = start + length / 2;
      add(board, drift[0], 0, surfaceHeight(style, distance) + 0.018, -distance,
        deckWidth + 0.04, 0.04, length / Math.cos(slope) + 0.02, slope);
    });
    let step = 0;
    for (let distance = 0.6; distance < style.length - 0.4; distance += 0.85, step++) {
      const height = surfaceHeight(style, distance);
      const wobble = Math.sin(step * 2.3) * 0.5 + 0.5;
      for (const side of [-1, 1]) {
        add(lump, drift[(step + (side > 0 ? 1 : 0)) % 4], side * (deckWidth / 2 - 0.08), height + 0.06, -distance,
          0.3 + wobble * 0.12, 0.1 + wobble * 0.06, 0.62, 0.1, step, side * 0.2);
      }
      if (distance > rampLength && distance < flatEnd && step % 2 === 0) {
        for (const side of [-1, 1]) {
          const length = 0.12 + ((step * 7 + (side > 0 ? 3 : 0)) % 5) * 0.04;
          add(icicle, frost[step % 2], side * (deckWidth / 2 - 0.05), style.rise - 0.28 - length / 2,
            -distance - side * 0.2, 0.05, length, 0.05, Math.PI, 0, 0);
        }
      }
    }
  });
}

// Rain puddles in the hollows of the flat part of the deck.
function buildPuddles(style) {
  return facets(add => {
    const spots = [[-0.42, 0.18, 0.7], [0.36, 0.42, 0.55], [-0.1, 0.7, 0.85], [0.5, 0.88, 0.45]];
    const flat = style.length - 2 * rampLength;
    spots.forEach(([x, at, size]) => {
      add(disc, 0x6f8288, x, style.rise + 0.004, -(rampLength + flat * at), size, 0.006, size * 0.6);
      add(disc, 0xa9bcc0, x - size * 0.15, style.rise + 0.008, -(rampLength + flat * at) + size * 0.06,
        size * 0.22, 0.004, size * 0.14);
    });
  });
}

function buildDeck(style, plankMaterial, beamMaterial) {
  const mesh = new THREE.Group();
  const sections = deckSections(style);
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

// getTheme gives the surface weather: 'snow' covers the decks, 'storm'
// soaks them, anything else leaves them dry.
export function createPlatformLogic(scene, getTheme = () => null) {
  const wood = getRunnerTexture('wood');
  const plankMaterial = new THREE.MeshLambertMaterial({ map: wood });
  const beamMaterial = new THREE.MeshLambertMaterial({ map: wood, color: 0x6e4a31 });
  // Rain darkens the wood and gives it a damp sheen.
  const wetPlank = new THREE.MeshPhongMaterial({ map: wood, color: 0x8a847e, specular: 0x3d4a52, shininess: 38 });
  const wetBeam = new THREE.MeshPhongMaterial({ map: wood, color: 0x4c3524, specular: 0x2c363c, shininess: 30 });
  const snowMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  const puddleMaterial = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x8fa3ad, shininess: 90 });
  const metal = RUNNER_THEME.tunnel.platform;
  const tunnelPlank = new THREE.MeshPhongMaterial({
    color: metal.plate, specular: metal.shine, shininess: 72, map: getRunnerTexture('treadPlate')
  });
  const tunnelBeam = new THREE.MeshPhongMaterial({
    color: metal.support, specular: metal.shine, shininess: 48
  });
  const decks = deckStyles.map(style => {
    const { mesh, planks } = buildDeck(style, plankMaterial, beamMaterial);
    const supports = [...mesh.children].filter(part => part !== planks);
    const snow = new THREE.Mesh(buildSnowCover(style), snowMaterial);
    snow.castShadow = snow.receiveShadow = true;
    const puddles = new THREE.Mesh(buildPuddles(style), puddleMaterial);
    snow.visible = puddles.visible = false;
    mesh.add(snow, puddles);
    scene.add(mesh);
    return { style, mesh, planks, supports, snow, puddles, woodColors: planks.instanceColor };
  });
  let underwaterDecks = false;

  function dress() {
    const theme = underwaterDecks ? null : getTheme();
    const wet = theme === 'storm';
    for (const { planks, supports, snow, puddles, woodColors } of decks) {
      planks.instanceColor = underwaterDecks ? null : woodColors;
      planks.material = underwaterDecks ? tunnelPlank : wet ? wetPlank : plankMaterial;
      for (const part of supports) part.material = underwaterDecks ? tunnelBeam : wet ? wetBeam : beamMaterial;
      snow.visible = theme === 'snow';
      puddles.visible = wet;
    }
  }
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
    prepareMaterials(preview, underwater = false) {
      if (underwater) {
        preview.add(new THREE.InstancedMesh(board, tunnelPlank, 1), new THREE.Mesh(board, tunnelBeam));
        return;
      }
      const theme = getTheme();
      const wet = theme === 'storm';
      const planks = new THREE.InstancedMesh(board, wet ? wetPlank : plankMaterial, 1);
      planks.instanceColor = decks[0].woodColors;
      preview.add(planks, new THREE.Mesh(board, wet ? wetBeam : beamMaterial));
      if (wet) preview.add(decks[0].puddles.clone());
      if (theme === 'snow') preview.add(decks[0].snow.clone());
    },
    setUnderwater(underwater, ruined = false) {
      disabled = ruined;
      underwaterDecks = underwater;
      if (disabled) decks.forEach(({ mesh }) => { mesh.visible = false; });
      dress();
    },
    reset() {
      decks.forEach(({ mesh }) => { mesh.visible = false; });
      dress();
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
