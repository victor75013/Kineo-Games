import { createReefMaterial, reef } from './Reef.js';
import * as THREE from '../../../core/three.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { batch, tint } from './ArchGeometry.js';
import { facets } from './SceneryGeometry.js';
import { createTunnelWreck } from './TunnelWreck.js';

const palette = RUNNER_THEME.tunnel;
const bedY = -2.995;
export const tunnelWaterWidth = 192;
const sides = [-1, 1];
const wreckSites = new Map([
  [2, { side: 1, distance: 11.6, z: -0.5, yaw: -0.59, roll: -0.20, collapsed: false }],
  [6, { side: -1, distance: 13.9, z: 0.9, yaw: 0.48, roll: 0.32, collapsed: true }],
  [7, { side: 1, distance: 29, z: -1.0, yaw: 0.83, roll: 0.27, collapsed: true }]
]);

function useWaterDistance(shader) {
  const viewPosition = 'varying vec3 waterViewPosition;\n';
  shader.vertexShader = viewPosition + shader.vertexShader.replace(
    '#include <fog_vertex>', '#include <fog_vertex>\nwaterViewPosition = mvPosition.xyz;'
  );
  shader.fragmentShader = viewPosition + shader.fragmentShader.replace(
    '#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replaceAll('vFogDepth', 'length(waterViewPosition)')
  );
}

export function createTunnelSurface(color, kind, time, { caustic, limestone, ...options } = {}) {
  const material = new THREE.MeshLambertMaterial({ color, ...options });
  material.customProgramCacheKey = () => 'tunnel-surface-' + kind + (limestone ? '-limestone' : '');
  material.onBeforeCompile = shader => {
    shader.uniforms.tunnelTime = time;
    shader.uniforms.causticTint = caustic ?? { value: new THREE.Color(palette.caustic) };
    shader.vertexShader = 'varying vec3 tunnelPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ntunnelPosition = (modelMatrix * vec4(position, 1.0)).xyz;'
    );
    if (kind !== 'deck') useWaterDistance(shader);
    if (limestone) {
      shader.uniforms.limestone = { value: limestone };
      shader.vertexShader = 'varying vec3 limestonePosition;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nlimestonePosition = position;'
      );
      shader.fragmentShader = 'varying vec3 limestonePosition; uniform sampler2D limestone;\n' +
        shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          vec3 pos = limestonePosition;
          vec2 uv = (pos.xz + pos.y * vec2(0.65, 0.41)) * 0.25;
          float grain = texture2D(limestone, uv).r;
          float detail = 1.0 - smoothstep(13.0, 55.0, length(waterViewPosition));
          diffuseColor.rgb *= mix(1.0, 0.67 + 0.60 * grain, detail);
        `);
    }
    if (kind === 'deck') {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 plate = mapTexelToLinear(texture2D(map, vUv));
          diffuseColor.rgb *= mix(vec3(1.0), plate.rgb, 0.51);
        #endif
      `);
    }
    shader.fragmentShader = `
      varying vec3 tunnelPosition;
      uniform float tunnelTime;
      uniform vec3 causticTint;

      float waterLight(vec2 p) {
        float t = tunnelTime * 0.53;
        p += vec2(sin(p.y * 1.65 + t), cos(p.x * 1.36 - t)) * 0.57;
        float a = sin(p.x * 1.96 + p.y * 0.53 + 0.57 * sin(p.y * 3.2 - t));
        float b = sin(p.y * 2.27 - p.x * 0.64 + 0.66 * cos(p.x * 2.65 + t));
        float pattern = min(abs(a + 0.28 * b), abs(b - 0.37 * a));
        return (1.0 - smoothstep(0.026, 0.26, pattern)) *
          (0.50 + 0.50 * sin(p.x * 1.71 + p.y * 2.27 + t) * sin(p.y - t));
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 p = tunnelPosition.xz;
      float caustic = waterLight(p * ${kind === 'water' ? '1.04' : '0.83'});
      ${kind === 'water' ? `
        float swell = 0.5 + 0.5 * sin(p.x * 0.68 + p.y * 0.54 + sin(p.y * 0.42 - tunnelTime * 0.4));
        float rippleDetail = 1.0 - smoothstep(13.0, 60.0, length(waterViewPosition));
        diffuseColor.rgb *= 0.74 + 0.45 * swell;
        diffuseColor.rgb = mix(diffuseColor.rgb, causticTint, caustic * rippleDetail * 0.58);
      ` : kind === 'sand' ? `
        float silt = sin(p.x * 5.2 + p.y * 3.4 + 0.95 * sin(p.x * 1.3 - p.y * 0.78));
        float drift = 0.52 * sin(p.x * 0.68 + p.y * 0.22) + 0.48 * cos(p.y * 0.71 - p.x * 0.38);
        float shallows = mix(0.37, 1.0, smoothstep(-8.0, -2.4, tunnelPosition.y));
        float siltDetail = 1.0 - smoothstep(9.0, 30.0, length(waterViewPosition));
        float rippleDetail = 1.0 - smoothstep(17.0, 56.0, length(waterViewPosition));
        diffuseColor.rgb *= (0.91 + 0.05 * silt * siltDetail + 0.17 * drift) * mix(0.82, 1.0, shallows);
        diffuseColor.rgb = mix(diffuseColor.rgb, causticTint, caustic * rippleDetail * shallows * 0.19);
      ` : `
        float lamp = exp(-1.35 * (1.0 - cos(p.y * 0.785398)));
        diffuseColor.rgb *= 0.78 + 0.29 * lamp;
        diffuseColor.rgb = mix(diffuseColor.rgb, causticTint, caustic * 0.22);
      `}
    `);
  };
  return material;
}

function createCurrentMaterial(time) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.customProgramCacheKey = () => 'tunnel-current';
  material.onBeforeCompile = shader => {
    shader.uniforms.tunnelTime = time;
    shader.vertexShader = 'uniform float tunnelTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        float height = max(0.0, transformed.y + 2.995);
        float phase = tunnelTime * 1.15 + transformed.z * 0.22 + transformed.x * 0.27;
        transformed.x += height * height * 0.027 * sin(phase);
        transformed.z += height * height * 0.023 * cos(phase + 0.75);
      `
    );
    useWaterDistance(shader);
  };
  return material;
}

function createSuspension(time) {
  const material = new THREE.PointsMaterial({
    color: palette.glass, size: 0.078, transparent: true, opacity: 0.54, depthWrite: false
  });
  material.customProgramCacheKey = () => 'tunnel-suspension';
  material.onBeforeCompile = shader => {
    shader.uniforms.tunnelTime = time;
    shader.vertexShader = 'uniform float tunnelTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        float phase = transformed.x + transformed.z;
        transformed.y = mod(transformed.y + 1.9 + tunnelTime * (0.27 + 0.12 * sin(phase)), 8.8) - 1.9;
        transformed.z += 0.36 * sin(tunnelTime * 0.5 + phase);
      `
    );
    useWaterDistance(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float radius = length(gl_PointCoord - 0.5);
      diffuseColor.a *= 1.0 - smoothstep(0.12, 0.5, radius);
    `);
  };
  return material;
}

export function createTunnelScenery(radius, length, time, caustic) {
  const smoothstep = THREE.MathUtils.smoothstep;
  const reefMaterial = createReefMaterial(time);
  const stone = new THREE.IcosahedronGeometry(1, 2);
  const pebble = new THREE.DodecahedronGeometry(1, 0);
  const masonry = new THREE.BoxGeometry(1, 1, 1);
  const limestoneUrl = new URL('../../../../assets/runner/art/underwater-limestone.jpg', import.meta.url);
  const limestone = new THREE.TextureLoader().load(limestoneUrl.href);
  limestone.wrapS = limestone.wrapT = THREE.MirroredRepeatWrapping;
  limestone.anisotropy = 4;
  const rockMaterial = createTunnelSurface(0xffffff, 'sand', time, { vertexColors: true, caustic, limestone });
  const wreckMaterial = createTunnelSurface(0xffffff, 'sand', time, { vertexColors: true, side: THREE.DoubleSide, caustic });
  const sandMaterial = createTunnelSurface(palette.riverbed, 'sand', time, { vertexColors: true, caustic, limestone });
  const plantMaterial = createCurrentMaterial(time);
  const pointsMaterial = createSuspension(time);

  return function* addScenery(chunk, section) {
    let seed = 193 + 977 * section;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function depth(x, z) {
      const bank = Math.abs(x) - radius;
      const slope = smoothstep(bank, 5, 37);
      const shelf = smoothstep(bank, 16, 29) * (1 - smoothstep(bank, 37, 59));
      // Match the elevation and its slope where recycled sections meet.
      const wave = Math.sin(Math.PI * THREE.MathUtils.clamp(z / length + 0.5, 0, 1)) ** 2;
      const drift = Math.sin(x * 0.36 + section * 1.53) * 0.58 + Math.cos(x * 0.57 - z * 0.44) * 0.42;
      return bedY - 5.2 * slope + 1.4 * shelf + wave * drift * (0.25 + 0.95 * slope);
    }

    // Keep major rocks clear of the hull footprints, including across section seams.
    const wreckFootprints = [...wreckSites].filter(([index]) => Math.abs(section - index) <= 1).map(([index, site]) => ({
      x: site.side * (radius + site.distance),
      z: site.z + (section - index) * length,
      cosine: Math.cos(site.yaw),
      sine: Math.sin(site.yaw)
    }));
    function overlapsHull(x, z, margin) {
      return wreckFootprints.some(footprint => {
        const dx = x - footprint.x, dz = z - footprint.z;
        const across = dx * footprint.cosine - dz * footprint.sine;
        const along = dx * footprint.sine + dz * footprint.cosine;
        return Math.abs(across) < 2.15 + margin && Math.abs(along) < 5.85 + margin;
      });
    }

    const site = wreckSites.get(section);
    if (site) {
      const { side, distance, z, yaw, roll, collapsed } = site;
      const x = side * (radius + distance);
      const wreck = createTunnelWreck(collapsed, wreckMaterial);
      wreck.position.set(x, depth(x, z) - 0.27, z);
      wreck.rotation.set(0.055, yaw, roll, 'YXZ');
      chunk.add(wreck);
      yield;
    }

    const bed = new THREE.PlaneGeometry(tunnelWaterWidth, length, 96, 10);
    bed.rotateX(-Math.PI / 2);
    const bedPositions = bed.getAttribute('position');
    const sandColors = [];
    const sand = new THREE.Color();
    const pale = new THREE.Color(0xf0f0d7), deep = new THREE.Color(0x779c9e);
    for (let vertex = 0; vertex < bedPositions.count; vertex++) {
      const x = bedPositions.getX(vertex), z = bedPositions.getZ(vertex);
      bedPositions.setY(vertex, depth(x, z));
      sand.copy(pale).lerp(deep, smoothstep(Math.abs(x), 11, 64));
      sandColors.push(sand.r, sand.g, sand.b);
    }
    bed.setAttribute('color', new THREE.Float32BufferAttribute(sandColors, 3));
    bed.computeVertexNormals();
    chunk.add(new THREE.Mesh(bed, sandMaterial));

    yield;
    const rocks = facets(add => {
      for (const side of sides) {
        for (let index = 0; index < 19; index++) {
          const large = index % 5 === 0;
          const size = large ? 0.45 + random() * 0.71 : 0.10 + random() * 0.39;
          const x = side * (radius + 0.85 + random() * (large ? 10 : 9));
          const z = (random() - 0.5) * length;
          const y = depth(x, z);
          const color = palette.stones[index % palette.stones.length];
          if (large && overlapsHull(x, z, size)) continue;
          add(large ? stone : pebble, color, x, y, z, size * 1.47, size * 0.74, size,
            random() * 0.33, random() * Math.PI, random() * 0.38);
          if (large) {
            add(pebble, palette.reeds[0], x + side * size * 0.24, y + size * 0.58,
              z + size * 0.23, size * 0.60, size * 0.14, size * 0.37, 0.22, 1.15);
          }
        }

        // Patchy outcrops leave stretches of open sand between the glass and the far bank.
        for (let outcrop = 0; outcrop < 3; outcrop++) {
          const outer = outcrop > 0;
          const x = side * (radius + (outer ? 29 + outcrop * 9 : 13) + random() * 6);
          const z = (random() - 0.5) * length;
          const size = outer ? 1.65 + random() * 1.9 : 1.25 + random() * 0.94;
          const color = palette.stones[(outcrop + section) % palette.stones.length];
          if (overlapsHull(x, z, size * 1.4)) continue;
          add(stone, color, x, depth(x, z) - size * 0.18, z, size * 1.59, size * 0.64, size * 1.44,
            random() * 0.62, random() * Math.PI, random() * 0.58);
          for (let chip = 0; chip < 4; chip++) {
            const px = x + (random() - 0.5) * size * 4.1;
            const pz = z + (random() - 0.5) * size * 3.3;
            const fragment = (0.19 + random() * 0.39) * size;
            add(pebble, palette.stones[(section + chip) % palette.stones.length],
              px, depth(px, pz), pz, fragment * 1.37, fragment * 0.79, fragment * 1.26,
              random() * 0.64, random() * Math.PI, random() * 0.48);
          }
        }

        // Offset the vestiges on the two banks so they frame different sightlines.
        if (section % 3 === (side > 0 ? 1 : 2)) {
          const x = side * (radius + 17 + random() * 5.8);
          const z = -3.1 + random() * 4.6;
          const y = depth(x, z) - 0.26;
          const rotation = -side * (0.77 + random() * 0.30);
          const fallen = Math.floor(section / 3) === 2;
          const scatter = [0x9b9b80, 0x7d8d85, 0x9d9a83, 0x7e8d77];
          function block(offset, lift, width, height, thickness, roll, index) {
            add(masonry, scatter[index % scatter.length],
              x + Math.cos(rotation) * offset, y + lift, z - Math.sin(rotation) * offset,
              width, height, thickness, 0.055, rotation, roll);
          }
          for (const post of sides) {
            block(post * 2.03, 0.39, 1.53, 1.06, 1.37, post * 0.05, 0);
            const courses = fallen && post < 0 ? 1 : 3;
            for (let row = 1; row <= courses; row++) {
              block(post * (2.03 - row * 0.035), 0.56 + row * 0.72,
                1.04 + random() * 0.14, 0.70, 1.09, (random() - 0.5) * 0.13, row);
            }
          }
          if (fallen) {
            for (let blockIndex = 0; blockIndex < 3; blockIndex++) {
              const offset = (blockIndex - 1) * 1.12;
              block(offset, 0.54, 0.94, 0.70, 1.06, -0.5 + random() * 0.76, blockIndex);
            }
          } else {
            for (let voussoir = 0; voussoir < 7; voussoir++) {
              const angle = (voussoir + 0.5) * Math.PI / 7;
              block(Math.cos(angle) * 1.98, 3.11 + Math.sin(angle) * 1.75,
                0.87, 0.98, 0.98, angle - Math.PI / 2, voussoir);
            }
          }
          for (let fragment = 0; fragment < 5; fragment++) {
            const px = x + (random() - 0.5) * 8;
            const pz = z + 1 + random() * 3.3;
            add(pebble, scatter[fragment % scatter.length], px, depth(px, pz), pz,
              0.6 + random() * 0.42, 0.44, 0.93, random(), random() * Math.PI, 0.1);
          }
        }
      }
    });
    chunk.add(new THREE.Mesh(rocks, rockMaterial));

    yield;
    const weeds = batch();
    for (const side of sides) {
      for (let cluster = 0; cluster < 10; cluster++) {
        const far = cluster >= 6;
        const x = side * (radius + (far ? 30 + random() * 26 : 1.8 + random() * 21));
        const z = (random() - 0.5) * length;
        const patchHeight = far ? 3.6 + random() * 3.0 : 1.12 + random() * 2.4;
        const foliage = (cluster + section) % 4 === 2 ? 0x878e53 : palette.reeds[cluster % palette.reeds.length];
        for (let blade = 0; blade < (far ? 5 : 6); blade++) {
          const height = patchHeight * (0.46 + random() * 0.54);
          const angle = random() * Math.PI * 2;
          const bend = 0.23 + random() * 1.46;
          const baseX = x + (random() - 0.5) * (far ? 3.8 : 2.32);
          const baseZ = z + (random() - 0.5) * (far ? 3.6 : 1.86);
          const floor = depth(baseX, baseZ);
          const width = 0.075 + random() * (far ? 0.24 : 0.18);
          const shade = 0.77 + random() * 0.22;
          function edge(step, side) {
            const spread = side * width * Math.sin(Math.PI * step) * (1 + 0.23 * Math.cos(step * 13 + blade));
            const offset = bend * step * step + Math.sin(step * 5 + blade) * step * 0.19;
            return [baseX + Math.cos(angle) * spread - Math.sin(angle) * offset,
              floor + height * step, baseZ + Math.sin(angle) * spread + Math.cos(angle) * offset];
          }
          for (let segment = 0; segment < 6; segment++) {
            const start = segment / 6, end = (segment + 1) / 6;
            weeds.quad(edge(start, -1), edge(start, 1), edge(end, 1), edge(end, -1),
              tint(foliage, shade * (0.51 + start * 0.50)), tint(foliage, shade * (0.65 + end * 0.55)));
          }
        }
      }
    }
    const plants = weeds.mesh();
    plants.material.dispose();
    plants.material = plantMaterial;
    plants.geometry.computeBoundingSphere();
    plants.geometry.boundingSphere.radius += 1;
    const garden = yield* reef(section, radius, length, reefMaterial, depth);
    plants.add(garden);
    chunk.add(plants);

    const points = [];
    for (let index = 0; index < 140; index++) {
      const side = index % 2 ? 1 : -1;
      const reach = index < 88 ? 16 : 54;
      points.push(side * (radius + 0.56 + random() * reach),
        -1.9 + random() * 8.8, (random() - 0.5) * length);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.computeBoundingSphere();
    geometry.boundingSphere.radius += 1;
    chunk.add(new THREE.Points(geometry, pointsMaterial));
    return plants;
  };
}
