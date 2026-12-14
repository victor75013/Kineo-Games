import * as THREE from '../../../core/three.js';
import { RUNNER_THEME } from '../theme/theme.js';
import { batch, tint } from './ArchGeometry.js';
import { facets } from './SceneryGeometry.js';

const palette = RUNNER_THEME.tunnel;
const bedY = -2.995;
const sides = [-1, 1];

export function createTunnelSurface(color, kind, time, options = {}) {
  const material = new THREE.MeshLambertMaterial({ color, ...options });
  material.customProgramCacheKey = () => 'tunnel-surface-' + kind;
  material.onBeforeCompile = shader => {
    shader.uniforms.tunnelTime = time;
    shader.uniforms.causticTint = { value: new THREE.Color(palette.caustic) };
    shader.vertexShader = 'varying vec3 tunnelPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\ntunnelPosition = (modelMatrix * vec4(position, 1.0)).xyz;'
    );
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
        diffuseColor.rgb *= 0.74 + 0.45 * swell;
        diffuseColor.rgb = mix(diffuseColor.rgb, causticTint, caustic * 0.58);
      ` : kind === 'sand' ? `
        float silt = sin(p.x * 4.9 + p.y * 3.5 + 1.35 * sin(p.x * 1.3 - p.y * 0.86));
        float stone = 0.52 * sin(p.x * 0.78 + p.y * 0.36) + 0.48 * cos(p.y * 0.93 - p.x * 0.55);
        diffuseColor.rgb *= 0.84 + 0.13 * silt + 0.19 * stone;
        diffuseColor.rgb = mix(diffuseColor.rgb, causticTint, caustic * 0.22);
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
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float radius = length(gl_PointCoord - 0.5);
      diffuseColor.a *= 1.0 - smoothstep(0.12, 0.5, radius);
    `);
  };
  return material;
}

export function createTunnelScenery(radius, length, time) {
  const stone = new THREE.IcosahedronGeometry(1, 1);
  const pebble = new THREE.DodecahedronGeometry(1, 0);
  const rockMaterial = createTunnelSurface(0xffffff, 'sand', time, { vertexColors: true });
  const plantMaterial = createCurrentMaterial(time);
  const pointsMaterial = createSuspension(time);

  return function addScenery(chunk, section) {
    let seed = 193 + 977 * section;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const rocks = facets(add => {
      for (const side of sides) {
        for (let index = 0; index < 17; index++) {
          const large = index % 4 === 0;
          const size = large ? 0.62 + random() * 1.25 : 0.16 + random() * 0.46;
          const x = side * (radius + 0.66 + random() * (large ? 10 : 7));
          const z = (random() - 0.5) * length;
          const color = palette.stones[index % palette.stones.length];
          add(large ? stone : pebble, color, x, bedY, z, size * 1.42, size * 0.86, size,
            random() * 0.51, random() * Math.PI, random() * 0.38);
          if (large) {
            add(pebble, palette.reeds[0], x + side * size * 0.22, bedY + size * 0.7,
              z + size * 0.12, size * 0.68, size * 0.17, size * 0.50, 0.22, 1.15);
          }
        }
        // Low gravel banks add an uneven silhouette behind the foreground plants.
        for (let index = 0; index < 5; index++) {
          const x = side * (radius + 12.5 + random() * 5);
          const z = (index / 5 - 0.4) * length;
          add(stone, palette.stones[(index + section) % 3], x, bedY - 0.43, z,
            1.8 + random() * 2.6, 2.3 + random() * 2.4, 2.25 + random() * 1.6,
            random(), random() * Math.PI, random() - 0.5);
        }
      }
    });
    chunk.add(new THREE.Mesh(rocks, rockMaterial));

    const weeds = batch();
    for (const side of sides) {
      for (let cluster = 0; cluster < 5; cluster++) {
        const x = side * (radius + 0.84 + random() * (cluster % 2 ? 3.9 : 8.0));
        const z = (cluster / 5 - 0.46) * length + random();
        for (let blade = 0; blade < 7; blade++) {
          const height = 0.78 + random() * (cluster % 2 ? 3.85 : 2.4);
          const angle = random() * Math.PI * 2;
          const bend = 0.27 + random() * 0.68;
          const baseX = x + (random() - 0.5) * 1.62;
          const baseZ = z + (random() - 0.5) * 1.46;
          const width = 0.09 + random() * 0.15;
          const color = palette.reeds[(blade + cluster) % palette.reeds.length];
          function edge(step, side) {
            const spread = side * width * Math.sin(Math.PI * step) * (1 + 0.23 * Math.cos(step * 13 + blade));
            const offset = bend * step * step + Math.sin(step * 5 + blade) * step * 0.19;
            return [baseX + Math.cos(angle) * spread - Math.sin(angle) * offset,
              bedY + height * step, baseZ + Math.sin(angle) * spread + Math.cos(angle) * offset];
          }
          for (let segment = 0; segment < 6; segment++) {
            const start = segment / 6, end = (segment + 1) / 6;
            weeds.quad(edge(start, -1), edge(start, 1), edge(end, 1), edge(end, -1),
              tint(color, 0.54 + start * 0.46), tint(color, 0.65 + end * 0.48));
          }
        }
      }
    }
    const plants = weeds.mesh();
    plants.material.dispose();
    plants.material = plantMaterial;
    plants.geometry.computeBoundingSphere();
    plants.geometry.boundingSphere.radius += 1;
    chunk.add(plants);

    const points = [];
    for (let index = 0; index < 112; index++) {
      const side = index % 2 ? 1 : -1;
      points.push(side * (radius + 0.56 + random() * 14), -1.9 + random() * 8.8, (random() - 0.5) * length);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.computeBoundingSphere();
    geometry.boundingSphere.radius += 1;
    chunk.add(new THREE.Points(geometry, pointsMaterial));
  };
}
