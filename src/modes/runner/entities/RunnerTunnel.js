import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_TEXTS } from '../texts/texts.js';
import { RUNNER_THEME } from '../theme/theme.js';

const palette = RUNNER_THEME.tunnel;
const steel = new THREE.MeshLambertMaterial({ color: palette.frame });
const trim = new THREE.MeshLambertMaterial({ color: palette.trim });
const light = new THREE.MeshBasicMaterial({ color: palette.light });
const amber = new THREE.MeshBasicMaterial({ color: palette.amber });
const box = new THREE.BoxGeometry(1, 1, 1);
const unitRing = new THREE.TorusGeometry(1, 0.065, 6, 32, Math.PI);

function beam(group, material, x, y, z, width, height, length) {
  const mesh = new THREE.Mesh(box, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, length);
  group.add(mesh);
  return mesh;
}

function arch(group, radius, height, y, z, material) {
  const ring = new THREE.Mesh(unitRing, material);
  ring.position.set(0, y, z);
  ring.scale.set(radius, height, 1);
  group.add(ring);
}

function vault(radius, height, length, opacity) {
  const geometry = new THREE.CylinderGeometry(1, 1, length, 32, 1, true, -Math.PI / 2, Math.PI);
  geometry.rotateX(-Math.PI / 2);
  geometry.scale(radius, height, 1);
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color: palette.glass, side: THREE.DoubleSide, transparent: true, opacity, depthWrite: false
  }));
}

export function createTunnelEntrance(bankZ) {
  const group = new THREE.Group();
  const width = RUNNER_CONFIG.tunnelEntranceWidth;
  const radius = width / 2;
  const roof = vault(radius, 2.45, 3.8, 0.29);
  roof.position.set(0, 0.13, -1.84);
  group.add(roof);
  for (const z of [0.09, -1.74, -3.58]) arch(group, radius, 2.45, 0.13, z, steel);
  arch(group, radius - 0.11, 2.24, 0.13, 0.15, light);
  for (const side of [-1, 1]) {
    beam(group, steel, side * radius, -0.02, -1.84, 0.17, 0.36, 3.8);
    beam(group, amber, side * (radius - 0.13), 0.013, -1.8, 0.07, 0.05, 3.7);
    beam(group, light, side * 0.22, 0.018, 0.92, 0.55, 0.026, 0.071).rotation.y = side * 0.54;
  }
  const ramp = beam(group, steel, 0, -0.54, -1.85, width, 0.15, 3.9);
  ramp.rotation.x = -0.235;
  arch(group, radius - 0.13, 2.2, 0.13, -3.57, light);

  addCrossingSign(group, RUNNER_TEXTS.tunnelEntrance, 2.72);
  group.position.z = bankZ;
  group.visible = false;
  return group;
}

function addCrossingSign(group, text, y) {
  const sign = document.createElement('canvas');
  sign.width = 256;
  sign.height = 64;
  const ctx = sign.getContext('2d');
  ctx.fillStyle = palette.sign.face;
  ctx.fillRect(0, 0, sign.width, sign.height);
  ctx.fillStyle = palette.sign.text;
  ctx.fillRect(8, 9, 3, 46);
  ctx.fillRect(245, 9, 3, 46);
  ctx.font = 'bold 36px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.44),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sign) }));
  board.position.set(0, y, 0.21);
  group.add(board);
}

function createTunnelExit() {
  const door = new THREE.Group();
  const halfWidth = RUNNER_CONFIG.tunnelEntranceWidth / 2;
  for (const side of [-1, 1]) {
    beam(door, steel, side * halfWidth, 1.24, -0.07, 0.22, 2.48, 0.54);
    beam(door, amber, side * (halfWidth - 0.09), 1.24, 0.22, 0.055, 2.2, 0.04);
    beam(door, light, side * 0.13, 1.59, -1.38, 0.31, 0.065, 0.03).rotation.z = side * -0.72;
  }
  beam(door, steel, 0, 2.49, -0.07, halfWidth * 2 + 0.22, 0.23, 0.54);
  beam(door, steel, 0, 1.18, -1.48, halfWidth * 2, 2.35, 0.12);
  beam(door, trim, 0, 0.16, -0.76, halfWidth * 2, 0.16, 1.65).rotation.x = 0.29;
  addCrossingSign(door, RUNNER_TEXTS.tunnelExit, 2.72);
  door.name = 'Tunnel exit';
  return door;
}

function rippledMaterial(color, time, surface) {
  const material = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    shader.uniforms.tunnelTime = time;
    shader.uniforms.causticTint = { value: new THREE.Color(palette.caustic) };
    shader.vertexShader = 'varying vec2 waterXZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nwaterXZ = (modelMatrix * vec4(position, 1.0)).xz;'
    );
    shader.fragmentShader = 'varying vec2 waterXZ;\nuniform float tunnelTime;\nuniform vec3 causticTint;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 p = waterXZ * ${surface ? '0.72' : '1.22'};
        float s = tunnelTime * 0.64;
        float wave = sin(p.x + sin(p.y * 1.53 - s)) + sin(p.y * 1.73 - p.x * 0.64 + s);
        float ripple = sin(p.y * 1.2 + p.x * 1.31 + wave * 1.3 - s);
        float caustic = pow(1.0 - abs(ripple), 5.0) * (0.66 + wave * 0.16);
        diffuseColor.rgb = mix(diffuseColor.rgb, causticTint, caustic * ${surface ? '0.62' : '0.27'});
      `);
  };
  material.customProgramCacheKey = () => surface ? 'tunnel-surface' : 'tunnel-caustics';
  return material;
}

function createRiverDetails(radius, length) {
  const stone = new THREE.IcosahedronGeometry(1, 1);
  const reed = new THREE.CylinderGeometry(0.018, 0.12, 1, 5);
  const fish = new THREE.IcosahedronGeometry(1, 1);
  const fin = new THREE.ConeGeometry(1, 1, 3);
  fin.rotateZ(-Math.PI / 2);
  const natural = new THREE.MeshLambertMaterial();
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  let seed = 193;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function instance(mesh, index, x, y, z, sx, sy, sz, tint, yaw = 0, lean = 0) {
    transform.position.set(x, y, z);
    transform.rotation.set(lean, yaw, -lean * 0.55);
    transform.scale.set(sx, sy, sz);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
    mesh.setColorAt(index, color.setHex(tint));
  }

  return function addRiverDetails(group, section) {
    const stones = new THREE.InstancedMesh(stone, natural, 28);
    const reeds = new THREE.InstancedMesh(reed, natural, 40);
    for (let index = 0; index < 28; index++) {
      const side = index % 2 ? 1 : -1;
      const size = 0.65 + random() * 1.85;
      instance(stones, index, side * (radius + 0.7 + random() * 12), -2.85, (random() - 0.5) * length,
        size * 1.4, size * 0.67, size, palette.stones[index % 3], random() * Math.PI);
    }
    for (let index = 0; index < 40; index++) {
      const cluster = Math.floor(index / 5);
      const side = cluster % 2 ? -1 : 1;
      const h = 1.4 + random() * 3.4;
      const x = side * (radius + 0.9 + (cluster % 3) * 1.6 + random() * 0.7);
      const z = (cluster / 8 - 0.45) * length + random();
      instance(reeds, index, x, -2.95 + h / 2, z, 1.05, h, 0.72, palette.reeds[index % 3],
        random() * 6, random() * 0.48 - 0.24);
    }
    group.add(stones, reeds);

    return [-1, 1].map(side => {
      const school = new THREE.Group();
      const bodies = new THREE.InstancedMesh(fish, natural, 9);
      const tails = new THREE.InstancedMesh(fin, natural, 9);
      const swimmers = [];
      for (let index = 0; index < 9; index++) {
        const x = (random() - 0.5) * 5;
        const y = (random() - 0.5) * 1.55;
        const z = (random() - 0.5) * 3;
        const size = 0.46 + random() * 0.44;
        const tint = palette.fish[(index < 7 ? section : section + 1) % 3];
        instance(bodies, index, x, y, z, size, size * 0.32, size * 0.21, tint);
        tails.setColorAt(index, color.setHex(tint));
        swimmers.push({ x, y, z, size });
      }
      school.add(bodies, tails);
      group.add(school);
      return {
        school, side, phase: section * 1.67 + side, y: 1.05 + (section * 3 % 5) * 0.75,
        swim(time) {
          swimmers.forEach(({ x, y, z, size }, index) => {
            const stroke = Math.sin(time * 11 + index * 1.7);
            transform.position.set(x - size, y, z + stroke * size * 0.18);
            transform.rotation.set(Math.PI, stroke * 0.58, 0);
            transform.scale.set(size * 0.62, size * 0.24, size * 0.31);
            transform.updateMatrix();
            tails.setMatrixAt(index, transform.matrix);
          });
          tails.instanceMatrix.needsUpdate = true;
        }
      };
    });
  };
}

function createShark() {
  const shark = new THREE.Group();
  const back = new THREE.MeshLambertMaterial({ color: palette.shark.back, side: THREE.DoubleSide });
  const belly = new THREE.MeshLambertMaterial({ color: palette.shark.belly });
  const eye = new THREE.MeshBasicMaterial({ color: palette.shark.eye });
  const body = new THREE.IcosahedronGeometry(1, 2);
  const tail = new THREE.Group();
  tail.position.z = 1.7;
  shark.add(tail);

  function oval(group, material, x, y, z, sx, sy, sz) {
    const mesh = new THREE.Mesh(body, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    group.add(mesh);
  }
  function fin(group, points) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, back));
  }
  oval(shark, back, 0, 0, 0, 0.58, 0.49, 2.04);
  oval(shark, belly, 0, -0.22, -0.15, 0.48, 0.31, 1.7);
  fin(shark, [[0, 0.25, -0.7], [0, 1.21, 0.19], [0, 0.28, 0.86]]);
  oval(tail, back, 0, 0, 0.33, 0.18, 0.19, 0.68);
  fin(tail, [[0, 0, 0.43], [0, 0.9, 1.24], [0, 0, 0.94]]);
  fin(tail, [[0, 0, 0.43], [0, -0.68, 1.16], [0, 0, 0.94]]);
  for (const side of [-1, 1]) {
    oval(shark, eye, side * 0.34, 0.07, -1.57, 0.068, 0.053, 0.071);
    fin(shark, [[side * 0.28, -0.13, -0.75], [side * 1.33, -0.37, 0.61], [side * 0.29, -0.15, 0.51]]);
  }
  return { shark, tail };
}

function createMermaid(colors) {
  const swimmer = new THREE.Group();
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const surfaces = Object.fromEntries(Object.entries(colors).map(([part, color]) =>
    [part, new THREE.MeshLambertMaterial({ color })]));

  function oval(parent, part, x, y, z, width, height, depth) {
    const mesh = new THREE.Mesh(geometry, surfaces[part]);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    parent.add(mesh);
    return mesh;
  }

  oval(swimmer, 'skin', 0, 0.21, -0.84, 0.24, 0.28, 0.28);
  oval(swimmer, 'hair', 0, 0.36, -0.69, 0.26, 0.22, 0.29);
  const hair = oval(swimmer, 'hair', 0, 0.37, -0.29, 0.24, 0.13, 0.49);
  oval(swimmer, 'clothes', 0, 0.06, -0.28, 0.32, 0.19, 0.46);
  const arms = [-1, 1].map(side => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.24, 0.07, -0.59);
    oval(arm, 'skin', side * 0.15, 0, -0.24, 0.092, 0.085, 0.34).rotation.y = -side * 0.49;
    swimmer.add(arm);
    return arm;
  });
  const tail = new THREE.Group();
  const fluke = new THREE.Group();
  fluke.position.z = 0.84;
  oval(tail, 'tail', 0, 0, 0.35, 0.31, 0.2, 0.68);
  oval(fluke, 'tail', 0, 0, 0.2, 0.17, 0.125, 0.39);
  for (const side of [-1, 1]) {
    oval(fluke, 'fin', side * 0.25, 0, 0.56, 0.22, 0.055, 0.46).rotation.y = side * 0.72;
  }
  tail.add(fluke);
  swimmer.add(tail);
  return { swimmer, tail, fluke, hair, arms };
}

function addStarfish(window, radius, section, materials) {
  const positions = [[0.38, -1.6], [0.85, 2.45], [2.28, 1.15], [2.69, -2.35]];
  positions.forEach(([baseAngle, z], index) => {
    const angle = baseAngle + Math.sin(section * 1.9 + index) * 0.13;
    const size = 0.21 + ((section + index * 3) % 8) * 0.027;
    const rotation = section * 1.31 + index * 0.76;
    const vertices = [];
    const surfacePoint = (arc, depth, offset) => {
      const theta = angle + arc / radius;
      return [(radius + offset) * Math.cos(theta), (radius + offset) * Math.sin(theta), z + depth];
    };
    const center = surfacePoint(0, 0, 0.073);
    const outline = Array.from({ length: 10 }, (_, point) => {
      const direction = rotation + point * Math.PI / 5;
      const reach = size * (point % 2 ? 0.41 : 1);
      return surfacePoint(Math.cos(direction) * reach, Math.sin(direction) * reach, 0.012);
    });
    for (let point = 0; point < outline.length; point++) {
      vertices.push(...center, ...outline[point], ...outline[(point + 1) % outline.length]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    const star = new THREE.Mesh(geometry, materials[(section + index) % materials.length]);
    star.name = 'Starfish';
    window.add(star);
  });
}

export function createRunnerTunnel(scene) {
  const length = 16;
  const radius = RUNNER_CONFIG.trackWidth / 2 + 0.34;
  const time = { value: 0 };
  const group = new THREE.Group();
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
  const water = rippledMaterial(palette.waterSurface, time, true);
  const floor = rippledMaterial(palette.deck, time, false);
  const bed = new THREE.MeshLambertMaterial({ color: palette.riverbed });
  const glass = vault(radius, radius, length, 0.12);
  const starfishMaterials = palette.starfish.map(color =>
    new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  const addRiverDetails = createRiverDetails(radius, length);
  const chunks = Array.from({ length: 7 }, (_, index) => {
    const chunk = new THREE.Group();
    const window = glass.clone();
    window.position.y = 0.48;
    addStarfish(window, radius, index, starfishMaterials);
    chunk.add(window);
    beam(chunk, floor, 0, -0.14, 0, radius * 2, 0.28, length);
    beam(chunk, bed, 0, -3.17, 0, 64, 0.35, length);
    beam(chunk, water, 0, 7.3, 0, 64, 0.1, length);
    for (const z of [-length / 4, length / 4]) {
      arch(chunk, radius, radius, 0.48, z, steel);
      arch(chunk, radius - 0.11, radius - 0.1, 0.48, z + 0.12, trim);
      beam(chunk, trim, 0, 0.004, z, radius * 2, 0.012, 0.075);
      for (const side of [-1, 1]) {
        beam(chunk, amber, side * (radius - 0.24), 0.15, z, 0.14, 0.14, 0.62);
        beam(chunk, light, side * 2.65, 3.86, z, 0.23, 0.11, 1.3);
      }
    }
    for (const side of [-1, 1]) {
      beam(chunk, steel, side * radius, 0.26, 0, 0.27, 0.52, length);
      beam(chunk, light, side * (radius - 0.15), 0.24, 0, 0.035, 0.047, length);
      for (const z of [-6, -2, 2, 6]) beam(chunk, trim, side * 1.25, 0.006, z, 0.046, 0.016, 1.72);
    }
    const schools = addRiverDetails(chunk, index);
    const patrol = index % 3 === 1 ? createShark() : null;
    if (patrol) chunk.add(patrol.shark);
    group.add(chunk);
    const mermaid = index % 4 === 2 ? createMermaid(palette.mermaids[index < 4 ? 0 : 1]) : null;
    if (mermaid) chunk.add(mermaid.swimmer);
    return { chunk, schools, patrol, mermaid };
  });
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { opacity: { value: 0 }, tint: { value: new THREE.Color(palette.background) } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform vec3 tint;
      uniform float opacity;
      void main() {
        float edge = smoothstep(0.12, 0.69, length(vUv - 0.5));
        gl_FragColor = vec4(tint, opacity * (0.64 + 0.36 * edge));
      }
    `,
    transparent: true, depthTest: false, depthWrite: false
  }));
  veil.frustumCulled = false;
  veil.renderOrder = 100;
  veil.visible = false;
  scene.add(veil);
  group.visible = false;
  scene.add(group);
  let elapsed = 0;
  function reveal(reducedMotion) {
    elapsed = 0;
    veil.visible = true;
    veil.material.uniforms.opacity.value = reducedMotion ? 0.32 : 0.92;
  }

  function updateWildlife() {
    for (const [index, { schools, patrol, mermaid }] of chunks.entries()) {
      for (const { school, side, phase, y, swim } of schools) {
        const drift = time.value * 0.78 + phase;
        school.position.set(side * (radius + 4.1 + 2.3 * Math.cos(drift)),
          y + 0.36 * Math.sin(drift * 0.53), 3.6 * Math.sin(drift));
        school.rotation.y = Math.atan2(-3.6 * Math.cos(drift), -side * 2.3 * Math.sin(drift));
        swim(time.value);
      }
      if (patrol) {
        const side = index === 1 ? -1 : 1;
        const phase = time.value * 0.55 + index * 0.85;
        patrol.shark.position.set(side * (radius + 4.65 + 1.85 * Math.cos(phase)),
          2.3 + Math.sin(phase * 2) * 0.4, 4.8 * Math.sin(phase));
        patrol.shark.rotation.y = Math.atan2(side * 1.85 * Math.sin(phase), -4.8 * Math.cos(phase));
        patrol.tail.rotation.y = Math.sin(time.value * 7 + index) * 0.42;
      }
      if (mermaid) {
        const { swimmer, tail, fluke, hair, arms } = mermaid;
        const side = index < 4 ? 1 : -1;
        const phase = time.value * 0.7 + index * 0.65;
        const kick = time.value * 5 + index;
        swimmer.position.set(side * (radius + 2.85 + 1.15 * Math.cos(phase)),
          2.25 + 0.65 * Math.sin(2 * phase), 4.3 * Math.sin(phase));
        swimmer.rotation.set(0.13 * Math.cos(2 * phase),
          Math.atan2(side * 1.15 * Math.sin(phase), -4.3 * Math.cos(phase)), 0.18 * Math.sin(phase));
        tail.rotation.x = 0.35 * Math.sin(kick);
        fluke.rotation.x = 0.43 * Math.sin(kick - 0.85);
        hair.rotation.z = 0.13 * Math.sin(kick - 1.4);
        arms[0].rotation.x = 0.22 * Math.sin(kick * 0.5);
        arms[1].rotation.x = -arms[0].rotation.x;
      }
    }
  }

  return {
    exits,
    reveal,
    clearReveal() { veil.visible = false; },
    updateReveal(dt, reducedMotion) {
      if (!veil.visible) return;
      elapsed += dt;
      const opacity = Math.max(0, 1 - elapsed / RUNNER_CONFIG.tunnelRevealTime) ** 2;
      veil.visible = opacity > 0;
      veil.material.uniforms.opacity.value = opacity * (reducedMotion ? 0.32 : 0.92);
    },
    start(reducedMotion) {
      chunks.forEach(({ chunk }, index) => { chunk.position.z = length * (0.5 - index); });
      exits.forEach((door, index) => placeExit(door, -(index + 0.5) * tunnelExitSpacing));
      time.value = 0;
      updateWildlife();
      reveal(reducedMotion);
    },
    setVisible(visible) { group.visible = visible; },
    update(distance, dt, reducedMotion) {
      for (const door of exits) {
        door.position.z += distance;
        if (door.position.z > 8) placeExit(door, door.position.z - tunnelExitSpacing * exits.length);
      }
      for (const { chunk } of chunks) {
        chunk.position.z += distance;
        if (chunk.position.z > length) chunk.position.z -= length * chunks.length;
      }
      if (!reducedMotion) {
        time.value += dt;
        updateWildlife();
      }
    }
  };
}
