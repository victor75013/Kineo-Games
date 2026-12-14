import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_TEXTS } from '../texts/texts.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { getRunnerTexture } from '../theme/materials.js';
import { facets } from './SceneryGeometry.js';
import { batch, tint } from './ArchGeometry.js';
import { createTunnelScenery, createTunnelSurface } from './TunnelScenery.js';
import { createTunnelWildlife } from './TunnelWildlife.js';

const palette = RUNNER_THEME.tunnel;
const steel = new THREE.MeshPhongMaterial({ color: palette.frame, specular: 0x5d9798, shininess: 25 });
const trim = new THREE.MeshPhongMaterial({ color: palette.trim, specular: 0xb9cbb4, shininess: 38 });
const light = new THREE.MeshBasicMaterial({ color: palette.light });
const amber = new THREE.MeshBasicMaterial({ color: palette.amber });
const box = new THREE.BoxGeometry(1, 1, 1);
const bolt = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
const girder = new THREE.TorusGeometry(1, 0.047, 8, 40, Math.PI);
const edging = new THREE.TorusGeometry(1, 0.016, 6, 40, Math.PI);
const sides = [-1, 1];

function beam(group, material, x, y, z, width, height, length) {
  const mesh = new THREE.Mesh(box, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, length);
  group.add(mesh);
  return mesh;
}

function arch(group, radius, height, y, z, material, fine = false) {
  const ring = new THREE.Mesh(fine ? edging : girder, material);
  ring.position.set(0, y, z);
  ring.scale.set(radius, height, fine ? 1.4 : 3.2);
  group.add(ring);
}

function vault(radius, height, length, opacity) {
  const geometry = new THREE.CylinderGeometry(1, 1, length, 48, 1, true, -Math.PI / 2, Math.PI);
  geometry.rotateX(-Math.PI / 2);
  geometry.scale(radius, height, 1);
  const material = new THREE.MeshBasicMaterial({
    color: palette.glass, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false
  });
  // Render the visible pane once and let the rim tint it at glancing angles.
  material.customProgramCacheKey = () => 'tunnel-glass';
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 paneNormal;\nvarying vec3 paneView;\n' +
      shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        paneNormal = normalMatrix * normal;
        paneView = -mvPosition.xyz;
      `);
    shader.fragmentShader = 'varying vec3 paneNormal;\nvarying vec3 paneView;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float edge = 1.0 - abs(dot(normalize(paneNormal), normalize(paneView)));
        diffuseColor.a *= 0.36 + 1.2 * edge * edge;
      `);
  };
  return new THREE.Mesh(geometry, material);
}

export function createTunnelEntrance(bankZ) {
  const group = new THREE.Group();
  const width = RUNNER_CONFIG.tunnelEntranceWidth;
  const radius = width / 2;
  const roof = vault(radius, 2.45, 3.8, 0.34);
  roof.position.set(0, 0.13, -1.84);
  group.add(roof);
  for (const z of [0.09, -1.74, -3.58]) {
    arch(group, radius, 2.45, 0.13, z, steel);
    arch(group, radius, 2.45, 0.13, z + 0.15, trim, true);
  }
  arch(group, radius - 0.07, 2.32, 0.13, 0.19, light, true);
  for (const side of sides) {
    beam(group, steel, side * radius, -0.02, -1.84, 0.17, 0.36, 3.8);
    beam(group, amber, side * (radius - 0.13), 0.013, -1.8, 0.07, 0.05, 3.7);
    beam(group, light, side * 0.22, 0.018, 0.92, 0.55, 0.026, 0.071).rotation.y = side * 0.54;
  }
  const ramp = beam(group, steel, 0, -0.54, -1.85, width, 0.15, 3.9);
  ramp.rotation.x = -0.235;
  arch(group, radius - 0.09, 2.29, 0.13, -3.57, light, true);

  addCrossingSign(group, RUNNER_TEXTS.tunnelEntrance, 2.72);
  group.position.z = bankZ;
  group.visible = false;
  return group;
}

const signMaterials = new Map();
function addCrossingSign(group, text, y) {
  if (!signMaterials.has(text)) {
    const sign = document.createElement('canvas');
    sign.width = 384;
    sign.height = 96;
    const ctx = sign.getContext('2d');
    ctx.fillStyle = palette.sign.face;
    ctx.fillRect(0, 0, sign.width, sign.height);
    ctx.strokeStyle = palette.sign.text;
    ctx.lineWidth = 3;
    ctx.strokeRect(7, 7, 370, 82);
    ctx.fillStyle = palette.sign.text;
    ctx.font = 'bold 53px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 192, 51, 333);
    const map = new THREE.CanvasTexture(sign);
    map.anisotropy = 4;
    signMaterials.set(text, new THREE.MeshBasicMaterial({ map }));
  }
  beam(group, trim, 0, y, 0.19, 1.84, 0.52, 0.13);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 0.44), signMaterials.get(text));
  board.position.set(0, y, 0.257);
  group.add(board);
}

function createTunnelExit() {
  const door = new THREE.Group();
  const halfWidth = RUNNER_CONFIG.tunnelEntranceWidth / 2;
  for (const side of sides) {
    beam(door, steel, side * halfWidth, 1.24, -0.07, 0.22, 2.48, 0.54);
    beam(door, trim, side * halfWidth, 1.24, 0.218, 0.2, 2.39, 0.05);
    beam(door, amber, side * (halfWidth - 0.058), 1.24, 0.249, 0.039, 2.2, 0.04);
    beam(door, trim, side * (halfWidth - 0.087), 1.22, -0.72, 0.12, 2.16, 0.15);
    beam(door, light, side * 0.13, 1.59, -1.38, 0.31, 0.065, 0.03).rotation.z = side * -0.72;
  }
  beam(door, steel, 0, 2.49, -0.07, halfWidth * 2 + 0.22, 0.23, 0.54);
  beam(door, steel, 0, 1.18, -1.48, halfWidth * 2, 2.35, 0.12);
  beam(door, trim, 0, 0.16, -0.76, halfWidth * 2, 0.16, 1.65).rotation.x = 0.29;
  addCrossingSign(door, RUNNER_TEXTS.tunnelExit, 2.72);
  door.name = 'Tunnel exit';
  return door;
}

function addStarfish(window, radius, section) {
  const positions = [[0.38, -1.6], [0.85, 2.45], [2.28, 1.15], [2.69, -2.35]];
  const surface = batch();
  const arm = [[-0.628, 0.37], [-0.36, 0.52], [-0.16, 0.85], [-0.06, 0.99],
    [0.06, 0.99], [0.16, 0.85], [0.36, 0.52]];
  positions.forEach(([baseAngle, z], index) => {
    const angle = baseAngle + Math.sin(section * 1.9 + index) * 0.13;
    const size = 0.27 + ((section + index * 3) % 8) * 0.029;
    const rotation = section * 1.31 + index * 0.76;
    const color = palette.starfish[(section + index) % palette.starfish.length];
    function point(direction, reach, offset) {
      const theta = angle + Math.cos(direction) * reach * size / radius;
      return [(radius + offset) * Math.cos(theta), (radius + offset) * Math.sin(theta),
        z + Math.sin(direction) * reach * size];
    }
    const rim = [], ridge = [], pads = [];
    for (let lobe = 0; lobe < 5; lobe++) {
      const heading = rotation + lobe * Math.PI * 2 / 5;
      for (const [direction, reach] of arm) {
        const bearing = heading + direction;
        rim.push(point(bearing, reach, 0.016));
        ridge.push(point(bearing, reach * 0.76, 0.055 + 0.13 * size * (1 - reach)));
        pads.push(point(bearing, reach * 0.81, -0.024));
      }
    }
    const back = point(0, 0, 0.063), belly = point(0, 0, -0.036);
    const edge = tint(color, 0.74), top = tint(color, 1.03), center = tint(color, 1.16);
    for (let i = 0; i < rim.length; i++) {
      const next = (i + 1) % rim.length;
      const tip = i % arm.length;
      const pad = tint(color, tip === 2 || tip === 4 ? 1.21 : 0.92);
      surface.quad(rim[i], rim[next], ridge[next], ridge[i], edge, top);
      surface.quad(rim[next], rim[i], pads[i], pads[next], edge, pad);
      surface.triangle(back, ridge[i], ridge[next], center, top, top);
      surface.triangle(belly, pads[next], pads[i], center, pad, pad);
    }
  });
  const stars = surface.mesh();
  stars.name = 'Starfish';
  window.add(stars);
}

function createSupports(radius, length) {
  const frame = new THREE.Group();
  for (const z of [-length / 4, length / 4]) {
    arch(frame, radius, radius, 0.48, z, steel);
    arch(frame, radius - 0.12, radius - 0.12, 0.48, z + 0.13, trim, true);
    beam(frame, trim, 0, 0.004, z, radius * 2, 0.012, 0.055);
    for (const side of sides) {
      beam(frame, steel, side * (radius - 0.15), 0.13, z, 0.28, 0.32, 1.10);
      beam(frame, amber, side * (radius - 0.30), 0.186, z, 0.047, 0.062, 0.78);
      beam(frame, steel, side * 2.65, 3.91, z, 0.36, 0.17, 1.48);
      beam(frame, light, side * 2.65, 3.81, z, 0.22, 0.055, 1.21);
    }
  }
  for (const side of sides) {
    beam(frame, steel, side * radius, 0.26, 0, 0.27, 0.52, length);
    beam(frame, trim, side * (radius - 0.12), 0.44, 0, 0.091, 0.085, length);
    beam(frame, light, side * (radius - 0.18), 0.37, 0, 0.028, 0.038, length);
    for (const z of [-6, -2, 2, 6]) beam(frame, trim, side * 1.25, 0.006, z, 0.043, 0.016, 1.72);
  }
  // Reuse a single batch per finish across all tunnel sections.
  return [steel, trim, light, amber].map(material => ({
    material,
    geometry: facets(add => {
      for (const part of frame.children) {
        if (part.material !== material) continue;
        add(part.geometry, 0xffffff, ...part.position.toArray(), ...part.scale.toArray(),
          part.rotation.x, part.rotation.y, part.rotation.z);
      }
    })
  }));
}

export function createRunnerTunnel(scene) {
  const length = 16;
  const radius = RUNNER_CONFIG.trackWidth / 2 + 0.34;
  const time = { value: 0 };
  const group = new THREE.Group();
  group.name = 'Underwater tunnel';
  const { lanes, tunnelChance, tunnelExitSpacing } = RUNNER_CONFIG;
  const exits = Array.from({ length: 4 }, () => {
    const door = createTunnelExit();
    group.add(door);
    return door;
  });
  function placeExit(door, z) {
    door.visible = Math.random() < tunnelChance;
    door.position.set(Math.random() < 0.5 ? lanes[0] : lanes[lanes.length - 1], 0, z);
  }
  const tread = getRunnerTexture('treadPlate').clone();
  tread.wrapS = tread.wrapT = THREE.RepeatWrapping;
  tread.repeat.set(3, 5);
  tread.needsUpdate = true;
  const walkingSurface = createTunnelSurface(palette.deck, 'deck', time, { map: tread });
  const floor = [steel, steel, walkingSurface, steel, steel, steel];
  const bed = createTunnelSurface(palette.riverbed, 'sand', time);
  const water = createTunnelSurface(palette.waterSurface, 'water', time);
  const glass = vault(radius, radius, length, 0.25);
  const addScenery = createTunnelScenery(radius, length, time);
  const addWildlife = createTunnelWildlife(radius);

  const supportBolts = facets(add => {
    for (const z of [-length / 4, length / 4]) {
      for (let index = 1; index < 14; index++) {
        const angle = index * Math.PI / 14;
        add(bolt, palette.trim, radius * Math.cos(angle), 0.48 + radius * Math.sin(angle), z + 0.158,
          0.128, 0.045, 0.128, Math.PI / 2);
      }
    }
  });
  const boltsMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
  const supports = createSupports(radius, length);
  const isVisible = z => z >= -palette.fog.far - length && z <= length;
  const chunks = Array.from({ length: 7 }, (_, index) => {
    const chunk = new THREE.Group();
    const window = glass.clone();
    window.position.y = 0.48;
    addStarfish(window, radius, index);
    chunk.add(window, new THREE.Mesh(supportBolts, boltsMaterial));
    beam(chunk, floor, 0, -0.14, 0, radius * 2, 0.28, length);
    beam(chunk, bed, 0, -3.17, 0, 64, 0.35, length);
    beam(chunk, water, 0, 7.3, 0, 64, 0.1, length);
    for (const { geometry, material } of supports) chunk.add(new THREE.Mesh(geometry, material));
    addScenery(chunk, index);
    const updateWildlife = addWildlife(chunk, index);
    group.add(chunk);
    return { chunk, updateWildlife };
  });
  group.visible = false;
  scene.add(group);

  return {
    exits,
    start() {
      time.value = 0;
      chunks.forEach(({ chunk, updateWildlife }, index) => {
        chunk.position.z = length * (0.5 - index);
        chunk.visible = isVisible(chunk.position.z);
        updateWildlife(0);
      });
      exits.forEach((door, index) => placeExit(door, -(index + 0.5) * tunnelExitSpacing));
    },
    setVisible(visible) { group.visible = visible; },
    update(distance, dt, reducedMotion) {
      if (!reducedMotion) time.value += dt;
      for (const door of exits) {
        door.position.z += distance;
        if (door.position.z > 8) placeExit(door, door.position.z - tunnelExitSpacing * exits.length);
      }
      for (const { chunk, updateWildlife } of chunks) {
        chunk.position.z += distance;
        if (chunk.position.z > length) chunk.position.z -= length * chunks.length;
        const visible = isVisible(chunk.position.z);
        if (visible && (!reducedMotion || !chunk.visible)) updateWildlife(time.value);
        chunk.visible = visible;
      }
    }
  };
}
