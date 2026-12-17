import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_TEXTS } from '../texts/texts.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { getRunnerTexture } from '../theme/materials.js';
import { facets } from './SceneryGeometry.js';
import { batch, tint } from './ArchGeometry.js';
import { SceneryGroup } from './SceneryGroup.js';
import { createTunnelScenery, createTunnelSurface, tunnelWaterWidth } from './TunnelScenery.js';
import { createTunnelWildlife } from './TunnelWildlife.js';
import { createTunnelCracks } from './TunnelDamage.js';
import { createIglooPortal, IGLOO_SIGN_POSITION } from './IglooPortal.js';
import { CAVE_SIGN_POSITION, createCavePortal, SEA_CAVE_SIGN_POSITION } from './CavePortal.js';

const palette = RUNNER_THEME.tunnel;
const damagedPalette = RUNNER_THEME.ruins.tunnel;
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

// Two gate profiles and the long tunnel share their immutable panes.
const vaultGeometries = new Map();
function vault(radius, height, length, opacity) {
  const key = `${radius}/${height}/${length}`;
  if (!vaultGeometries.has(key)) {
    const pane = new THREE.CylinderGeometry(1, 1, length, 48, 1, true, -Math.PI / 2, Math.PI);
    pane.rotateX(-Math.PI / 2);
    pane.scale(radius, height, 1);
    vaultGeometries.set(key, pane);
  }
  const geometry = vaultGeometries.get(key);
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

const gateRadius = RUNNER_CONFIG.tunnelEntranceWidth / 2;
const gateProfile = {
  shell: [gateRadius + 0.26, -0.28, 1.94, 2.78],
  opening: [gateRadius + 0.018, -0.03, 1.84, RUNNER_CONFIG.tunnelEntranceHeight],
  rim: [gateRadius + 0.092, -0.104, 1.868, 2.557]
};

function drawGateProfile(path, [halfWidth, bottom, shoulder, top]) {
  const corner = shoulder + (top - shoulder) * 0.68;
  path.moveTo(-halfWidth, bottom);
  path.lineTo(-halfWidth, shoulder);
  path.lineTo(-halfWidth * 0.78, corner);
  path.quadraticCurveTo(-halfWidth * 0.68, top, -halfWidth * 0.43, top);
  path.lineTo(halfWidth * 0.43, top);
  path.quadraticCurveTo(halfWidth * 0.68, top, halfWidth * 0.78, corner);
  path.lineTo(halfWidth, shoulder);
  path.lineTo(halfWidth, bottom);
  path.closePath();
  return path;
}

function gateFrame(outer, inner, depth, bevel = 0) {
  const shape = drawGateProfile(new THREE.Shape(), outer);
  shape.holes.push(drawGateProfile(new THREE.Path(), inner));
  return new THREE.ExtrudeGeometry(shape, {
    depth, steps: 1, curveSegments: 8,
    bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1
  });
}

const gateHousing = gateFrame(gateProfile.shell, gateProfile.opening, 0.36, 0.048);
const gateRim = gateFrame(gateProfile.rim, gateProfile.opening, 0.046, 0.009);
const rearRim = gateFrame(gateProfile.shell, gateProfile.opening, 0.14, 0.018);
const gateLamp = new THREE.BoxGeometry(0.13, 0.39, 0.085);
const gateSigns = new Map();
const passageWindows = new Map();
const gateTread = new THREE.MeshPhongMaterial({
  color: palette.deck, specular: 0x85aba6, shininess: 25
});

function gateSign(ascending) {
  if (!gateSigns.has(ascending)) {
    const sign = document.createElement('canvas');
    sign.width = 576;
    sign.height = 144;
    const ctx = sign.getContext('2d');
    const ink = ascending ? '#ffd48d' : '#a2f5e8';
    ctx.fillStyle = palette.sign.face;
    ctx.fillRect(0, 0, sign.width, sign.height);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(7, 7, 562, 130);
    ctx.fillStyle = ink;
    ctx.fillRect(16, 16, 130, 112);
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = palette.sign.face;
    const direction = ascending ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(51, 72 - direction * 13);
    ctx.lineTo(81, 72 + direction * 20);
    ctx.lineTo(111, 72 - direction * 13);
    ctx.stroke();
    ctx.fillStyle = palette.sign.text;
    ctx.font = 'bold 77px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ascending ? RUNNER_TEXTS.tunnelExit : RUNNER_TEXTS.tunnelEntrance, 358, 75, 397);
    const map = new THREE.CanvasTexture(sign);
    map.anisotropy = 4;
    gateSigns.set(ascending, new THREE.MeshBasicMaterial({ map }));
  }
  return gateSigns.get(ascending);
}

function passageWindow(ascending, ruined = false) {
  const key = `${ascending}-${ruined}`;
  if (!passageWindows.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    if (ruined) {
      const [top, middle, bottom] = ascending ? damagedPalette.exit : damagedPalette.entrance;
      gradient.addColorStop(0, top);
      gradient.addColorStop(0.61, middle);
      gradient.addColorStop(1, bottom);
    } else if (ascending) {
      gradient.addColorStop(0, '#9fcdd3');
      gradient.addColorStop(0.58, '#fff1c8');
      gradient.addColorStop(1, '#a3c6b5');
    } else {
      gradient.addColorStop(0, '#112c38');
      gradient.addColorStop(0.63, '#164553');
      gradient.addColorStop(1, '#5ca89b');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const vignette = ctx.createRadialGradient(128, 132, 32, 128, 132, 175);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, ascending ? 'rgba(58,111,118,.56)' : 'rgba(0,17,28,.77)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    passageWindows.set(key, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) }));
  }
  return passageWindows.get(key);
}

function addGateMesh(group, material, geometry, x, y, z) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  group.add(part);
  return part;
}

let signGeometry;
let windowGeometry;

function createGateWindow() {
  const farShape = drawGateProfile(new THREE.Shape(), gateProfile.opening);
  const windowGeometry = new THREE.ShapeGeometry(farShape, 12);
  const uv = windowGeometry.getAttribute('uv');
  for (let vertex = 0; vertex < uv.count; vertex++) {
    uv.setXY(vertex, uv.getX(vertex) / (gateRadius * 2) + 0.5, uv.getY(vertex) / gateProfile.opening[3]);
  }
  return windowGeometry;
}

function createCrossingGate(ascending) {
  const group = new THREE.Group();
  const accent = ascending ? amber : light;
  const length = ascending ? 2.8 : 3.8;
  const pitch = ascending ? 0.18 : -0.235;
  const rise = Math.sin(pitch) * length;
  group.name = ascending ? 'Tunnel exit' : 'Tunnel entrance';
  gateTread.map ??= getRunnerTexture('treadPlate');

  const passage = vault(gateRadius + 0.055, 2.41, length, ascending ? 0.21 : 0.32);
  passage.position.set(0, 0.11 + rise / 2, -length / 2);
  passage.rotation.x = pitch;
  group.add(passage);

  // The metal frame is dressed as a cave (an igloo in the snow).
  const frame = [
    addGateMesh(group, steel, gateHousing, 0, 0, -0.24),
    addGateMesh(group, accent, gateRim, 0, 0, 0.12)
  ];
  for (const fraction of [0.47, 0.96]) {
    const rib = addGateMesh(group, trim, rearRim, 0, rise * fraction, -length * fraction);
    rib.scale.set(0.84, 0.95, 1);
  }
  frame.push(
    beam(group, steel, 0, 2.77, 0.12, 2.32, 0.54, 0.38),
    beam(group, trim, 0, 2.77, 0.32, 2.17, 0.48, 0.06)
  );
  signGeometry ??= new THREE.PlaneGeometry(2.07, 0.445);
  const sign = addGateMesh(group, gateSign(ascending), signGeometry, 0, 2.77, 0.354);

  for (const side of sides) {
    const x = side * (gateRadius + 0.16);
    frame.push(
      beam(group, trim, x, 0.14, 0.105, 0.31, 0.34, 0.58),
      beam(group, steel, x, 1.22, 0.172, 0.235, 0.56, 0.15),
      addGateMesh(group, accent, gateLamp, x, 1.22, 0.264)
    );
    for (const y of [0.48, 0.81, 1.65, 1.91]) {
      const rivet = addGateMesh(group, trim, bolt, x, y, 0.177);
      frame.push(rivet);
      rivet.rotation.x = Math.PI / 2;
      rivet.scale.set(0.092, 0.055, 0.092);
    }
    beam(group, steel, side * gateRadius, 0.24 + rise / 2, -length / 2,
      0.18, 0.39, length).rotation.x = pitch;
    beam(group, accent, side * (gateRadius - 0.11), 0.31 + rise / 2, -length / 2,
      0.057, 0.046, length * 0.92).rotation.x = pitch;
    for (const z of [0.44, 0.91, 1.37]) {
      beam(group, accent, side * 0.154, 0.018, z, 0.37, 0.016, 0.068).rotation.y = -side * 0.55;
    }
  }

  const deck = beam(group, gateTread, 0, rise / 2 - 0.087, -length / 2,
    gateRadius * 2, 0.17, length);
  deck.rotation.x = pitch;
  windowGeometry ??= createGateWindow();
  const end = addGateMesh(group, passageWindow(ascending), windowGeometry, 0, rise, -length - 0.06);
  end.scale.set(0.85, 0.96, 1);
  const signHome = sign.position.clone();
  const showFrame = visible => frame.forEach(part => { part.visible = visible; });
  if (ascending) {
    // The way back up leaves through a seashell arch; the ruined tunnel keeps its damaged gate.
    const cave = createCavePortal(true);
    group.add(cave);
    const dress = ruined => {
      cave.visible = !ruined;
      showFrame(ruined);
      if (ruined) sign.position.copy(signHome);
      else sign.position.set(...SEA_CAVE_SIGN_POSITION);
    };
    dress(false);
    group.userData.setRuined = ruined => {
      passage.material.color.setHex(ruined ? damagedPalette.glass : palette.glass);
      end.material = passageWindow(ascending, ruined);
      dress(ruined);
    };
  } else {
    // At the riverbank: a mossy cave, or an igloo when it snows.
    const cave = createCavePortal(false);
    group.add(cave);
    let igloo;
    group.userData.setSnow = snowy => {
      if (snowy && !igloo) {
        igloo = createIglooPortal();
        group.add(igloo);
      }
      if (igloo) igloo.visible = snowy;
      cave.visible = !snowy;
      sign.position.set(...(snowy ? IGLOO_SIGN_POSITION : CAVE_SIGN_POSITION));
    };
    showFrame(false);
    group.userData.setSnow(false);
    group.userData.setRuined = ruined => {
      passage.material.color.setHex(ruined ? damagedPalette.glass : palette.glass);
      end.material = passageWindow(ascending, ruined);
    };
  }

  return group;
}

export function createTunnelEntrance(bankZ) {
  const entrance = createCrossingGate(false);
  entrance.position.z = bankZ;
  entrance.visible = false;
  return entrance;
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

// Synchronous fallback for an immediate crossing. Resume the same build.
export function createRunnerTunnel(scene, preparation = prepareRunnerTunnel(scene)) {
  let step;
  do {
    step = preparation.next();
  } while (!step.done);
  return step.value;
}

// Keep the tunnel detached until all sections and their animals are ready.
export function* prepareRunnerTunnel(scene) {
  const length = 16;
  const radius = RUNNER_CONFIG.trackWidth / 2 + 0.34;
  const time = { value: 0 };
  const caustic = { value: new THREE.Color(palette.caustic) };
  const group = new SceneryGroup();
  group.name = 'Underwater tunnel';
  const { lanes, tunnelChance, tunnelExitSpacing } = RUNNER_CONFIG;
  const exits = [];
  for (let i = 0; i < 4; i++) {
    const door = createCrossingGate(true);
    group.add(door);
    exits.push(door);
    yield;
  }
  function placeExit(door, z, required = false) {
    door.visible = required || Math.random() < tunnelChance;
    door.position.set(Math.random() < 0.5 ? lanes[0] : lanes[lanes.length - 1], 0, z);
  }
  const tread = getRunnerTexture('treadPlate').clone();
  tread.wrapS = tread.wrapT = THREE.RepeatWrapping;
  tread.repeat.set(3, 5);
  tread.needsUpdate = true;
  const walkingSurface = createTunnelSurface(palette.deck, 'deck', time, { map: tread, caustic });
  const floor = [steel, steel, walkingSurface, steel, steel, steel];
  const water = createTunnelSurface(palette.waterSurface, 'water', time, { caustic });
  const glass = vault(radius, radius, length, 0.16);
  const addScenery = createTunnelScenery(radius, length, time, caustic);
  yield;
  const addWildlife = createTunnelWildlife(radius);
  yield;
  let ruined;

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
  const sectionCount = Math.ceil(palette.fog.far / length) + 2;
  const chunks = [];
  for (let index = 0; index < sectionCount; index++) {
    yield;
    const chunk = new SceneryGroup();
    const window = glass.clone();
    window.position.y = 0.48;
    chunk.add(window, new THREE.Mesh(supportBolts, boltsMaterial));
    beam(chunk, floor, 0, -0.14, 0, radius * 2, 0.28, length);
    beam(chunk, water, 0, 7.3, 0, tunnelWaterWidth, 0.1, length);
    for (const { geometry, material } of supports) chunk.add(new THREE.Mesh(geometry, material));
    const plants = yield* addScenery(chunk, index);
    group.add(chunk);
    yield;
    const wildlife = new THREE.Group();
    const paneAnimals = new THREE.Group();
    paneAnimals.position.y = window.position.y;
    addStarfish(paneAnimals, radius, index);
    wildlife.add(paneAnimals);
    chunk.add(wildlife);
    yield;
    const updateWildlife = addWildlife(wildlife, index);
    chunks.push({ chunk, window, plants, wildlife, updateWildlife });
  }
  group.visible = false;
  scene.add(group);

  function setRuined(enabled) {
    if (ruined === enabled) return;
    ruined = enabled;
    const finish = ruined ? damagedPalette : palette;
    water.color.setHex(finish.waterSurface);
    glass.material.color.setHex(finish.glass);
    glass.material.opacity = ruined ? 0.24 : 0.16;
    walkingSurface.color.setHex(finish.deck);
    caustic.value.setHex(finish.caustic);
    for (const door of exits) door.userData.setRuined(ruined);
    chunks.forEach((section, index) => {
      const { chunk, window, plants } = section;
      plants.visible = !ruined;
      if (ruined && !section.cracks) {
        section.cracks = createTunnelCracks(radius, length, index);
        window.add(section.cracks);
      }
      if (section.cracks) section.cracks.visible = ruined;
      section.wildlife.visible = !ruined;
    });
  }

  return {
    group,
    exits,
    start(damaged = false) {
      setRuined(damaged);
      time.value = 0;
      chunks.forEach(({ chunk, updateWildlife }, index) => {
        chunk.position.z = length * (0.5 - index);
        chunk.visible = isVisible(chunk.position.z);
        if (!ruined) updateWildlife(0);
      });
      exits.forEach((door, index) => placeExit(door, -(index + 0.5) * tunnelExitSpacing, ruined && index === 0));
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
        if (!ruined && visible && (!reducedMotion || !chunk.visible)) updateWildlife(time.value);
        chunk.visible = visible;
      }
    }
  };
}
