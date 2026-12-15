import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';

export const ruinedSoilColor = new THREE.Color(0x695343);
export const ruinedSoilMaterial = new THREE.MeshLambertMaterial({ color: ruinedSoilColor });

export const ruinedSoilShader = `
    float soilHash(vec2 cell, float period) {
      cell.y = mod(cell.y, period);
      return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    }
    float soilNoise(vec2 p, float frequency) {
      float period = frequency * ${RUNNER_CONFIG.segmentLength.toFixed(1)};
      vec2 cell = floor(p * frequency);
      vec2 f = fract(p * frequency);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(soilHash(cell, period), soilHash(cell + vec2(1.0, 0.0), period), f.x),
                 mix(soilHash(cell + vec2(0.0, 1.0), period), soilHash(cell + vec2(1.0), period), f.x), f.y);
    }
    vec3 soilTint(vec2 soilPosition) {
      float patches = soilNoise(soilPosition, 0.4) * 0.7 + soilNoise(soilPosition, 1.3) * 0.3;
      float clods = soilNoise(soilPosition, 6.7) * 0.65 + soilNoise(soilPosition, 15.1) * 0.35;
      float grain = soilNoise(soilPosition, 35.0);
      float depth = 1.0 / gl_FragCoord.w;
      float grainDetail = 1.0 - smoothstep(6.0, 19.0, depth);
      float clodDetail = 1.0 - smoothstep(15.0, 39.0, depth);
      vec3 earth = mix(vec3(0.62, 0.58, 0.57), vec3(1.26, 1.20, 1.09), smoothstep(0.17, 0.82, patches));
      return earth * (1.0 + (clods - 0.5) * 0.46 * clodDetail
        + (grain - 0.5) * 0.18 * grainDetail);
    }
  `;

ruinedSoilMaterial.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec2 soilPosition;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nsoilPosition = position.xz;'
  );
  shader.fragmentShader = 'varying vec2 soilPosition;\n' + ruinedSoilShader +
    shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    diffuseColor.rgb *= soilTint(soilPosition);
  `);
};
