import * as THREE from '../../../core/three.js';
import { RUNNER_THEME } from '../theme/theme.js';

const palette = RUNNER_THEME.ruins.fire;

function plumeMaterial() {
  return new THREE.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      fireTime: { value: 0 },
      fireEdge: { value: new THREE.Color(palette.edge) },
      fireGlow: { value: new THREE.Color(palette.glow) },
      fireCore: { value: new THREE.Color(palette.core) },
      fireSmoke: { value: new THREE.Color(palette.smoke) }
    },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 plume;
      varying float phase;
      varying float flameFraction;

      void main() {
        plume = uv;
        phase = instanceMatrix[3].x * 1.65 + instanceMatrix[3].z * 7.1;
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec2 size = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        flameFraction = instanceMatrix[2].z;
        mvPosition.x += position.x * size.x;
        mvPosition.xyz += (viewMatrix * vec4(0.0, position.y * size.y, 0.0, 0.0)).xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 plume;
      varying float phase;
      varying float flameFraction;
      uniform float fireTime;
      uniform vec3 fireEdge, fireGlow, fireCore, fireSmoke;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
      }

      void main() {
        vec2 p = vec2(plume.x * 2.0 - 1.0, plume.y);
        float time = fireTime + phase;
        float rise = p.y / flameFraction;
        float sway = (noise(vec2(time * 1.3, p.y * 5.0)) - 0.48) * 0.56 * p.y;
        float x = p.x - sway - 0.35 * p.y * p.y;
        float bend = (noise(vec2(rise * 2.1 - time * 2.2, phase)) - 0.5) * min(rise, 1.0) * 0.5;
        vec2 flow = vec2((x - bend) * 5.0 + phase, rise * 3.2 - time * 3.7);
        float tongues = noise(flow) * 0.71 + noise(flow * vec2(2.5, 1.8)) * 0.29;
        float profile = 1.04 - abs(x - bend) * (1.7 + rise * 1.15) - rise + (tongues - 0.42) * 1.05;
        float flame = smoothstep(-0.065, 0.16, profile) * smoothstep(0.0, 0.045, rise);
        vec3 heat = mix(fireEdge, fireGlow, smoothstep(0.03, 0.46, profile));
        heat = mix(heat, fireCore, smoothstep(0.27, 0.73, profile) * (1.0 - smoothstep(0.36, 0.9, rise)));

        vec2 drift = vec2(x * 4.8 + phase, p.y * 6.4 - time * 0.53);
        float billow = 0.72 * noise(drift) + 0.28 * noise(drift * 2.9);
        float smokeWidth = 0.23 + p.y * 0.57;
        float smoke = smoothstep(0.03, 0.49, smokeWidth - abs(x) + (billow - 0.5) * 0.55);
        smoke *= smoothstep(flameFraction * 0.52, flameFraction, p.y) * (1.0 - smoothstep(0.55, 1.0, p.y));
        smoke *= 0.72 * smoothstep(0.14, 0.78, billow);

        vec2 sparks = vec2(x * 7.0 + phase, p.y * 10.0 - time * 1.8);
        vec2 cell = floor(sparks);
        float spark = 1.0 - smoothstep(0.045, 0.15, length(fract(sparks) -
          vec2(0.19 + 0.62 * hash(cell), 0.42)));
        spark *= step(0.56, hash(cell + 17.0)) * (1.0 - smoothstep(0.36, 0.74, p.y)) *
          smoothstep(0.27, 0.48, p.y) * (1.0 - smoothstep(0.24, 0.7, abs(x)));

        float bright = max(flame, spark);
        float fill = bright + smoke * (1.0 - bright);
        float alpha = fill * (1.0 - smoothstep(0.78, 1.0, abs(p.x)));
        if (alpha < 0.014) discard;
        gl_FragColor = vec4(mix(fireSmoke, mix(heat, fireGlow, spark), bright / fill), alpha);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
        #include <fog_fragment>
      }
    `
  });
}

export function createRuinedFires(scene, segments) {
  const geometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const material = plumeMaterial();
  const transform = new THREE.Object3D();
  const sources = [];
  const plumes = segments.flatMap(segment => {
    const flames = segment.userData.ruinsFires;
    if (!flames.length) return [];
    const plumes = new THREE.InstancedMesh(geometry, material, flames.length);
    plumes.name = 'Fires and smoke';
    plumes.frustumCulled = false;
    flames.forEach(({ x, y, z, width, height, flameHeight }, fire) => {
      transform.position.set(x, y, z);
      transform.scale.set(width, height, flameHeight / height);
      transform.updateMatrix();
      plumes.setMatrixAt(fire, transform.matrix);
      sources.push({ segment, point: transform.position.clone(), flameHeight, z: 0 });
    });
    segment.add(plumes);
    plumes.visible = false;
    return [plumes];
  });
  const lights = Array.from({ length: 3 }, () => new THREE.PointLight(palette.light, 0, 10, 1));
  let enabled = false;

  return {
    proximity(point) {
      if (!enabled) return 0;
      const distance = Math.min(...lights.filter(light => light.intensity > 0)
        .map(light => light.position.distanceTo(point)));
      return 1 - THREE.MathUtils.smoothstep(distance, 4, 17);
    },
    setEnabled(value) {
      if (enabled === value) return;
      enabled = value;
      for (const plume of plumes) plume.visible = value;
      if (value) scene.add(...lights);
      else scene.remove(...lights);
    },
    update(dt, cameraZ) {
      if (!enabled) return;
      material.uniforms.fireTime.value += dt;
      const time = material.uniforms.fireTime.value;
      for (const source of sources) source.z = source.segment.position.z + source.point.z;
      sources.sort((a, b) => Math.abs(a.z - cameraZ + 6) - Math.abs(b.z - cameraZ + 6));
      lights.forEach((light, index) => {
        const source = sources[index];
        if (!source) {
          light.intensity = 0;
          return;
        }
        const { segment, point, flameHeight } = source;
        segment.updateWorldMatrix(true, false);
        light.position.copy(point);
        segment.localToWorld(light.position);
        light.position.y += flameHeight * 0.45;
        light.intensity = Math.min(1.7, flameHeight * 0.72) *
          (0.86 + 0.12 * Math.sin(time * 8 + point.x) + 0.08 * Math.sin(time * 14 + point.z));
      });
    }
  };
}
