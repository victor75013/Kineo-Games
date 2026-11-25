import * as THREE from '../../../core/three.js';
import { RUNNER_THEME } from '../theme/theme.js';

const weatherOptions = [
  {
    sky: 'runner-horizon.png',
    background: RUNNER_THEME.background,
    fog: RUNNER_THEME.fog
  },
  {
    sky: 'runner-horizon-overcast.jpg',
    canRain: true,
    background: 0x7d898d,
    fog: { color: 0x7d8986, near: 23, far: 94 },
    lighting: {
      hemisphere: { sky: 0xe0e8ec, ground: 0x737872, intensity: 0.98 },
      directional: { color: 0xd7e0e9, intensity: 0.34, shadows: false }
    }
  },
  {
    sky: 'runner-horizon-night-small-moon.jpg',
    background: 0x142848,
    fog: { color: 0x213c51, near: 19, far: 88 },
    lighting: {
      hemisphere: { sky: 0x7b9bd2, ground: 0x414e54, intensity: 0.63 },
      directional: { color: 0xa9c7f4, intensity: 0.44, position: [14, 25, -28] }
    },
    night: true
  }
];

function createRain(scene) {
  const width = 28;
  const height = 14;
  const depth = 40;
  const drops = Array.from({ length: 400 }, () => ({
    x: Math.random() * width - width / 2,
    y: Math.random() * height,
    z: Math.random() * depth - 34,
    speed: 13 + Math.random() * 6,
    length: 0.3 + Math.random() * 0.42
  }));
  const positions = new THREE.BufferAttribute(new Float32Array(drops.length * 6), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions);
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    color: 0xc6d9e3, transparent: true, opacity: 0.46, depthWrite: false
  }));
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines);

  return {
    setVisible(visible) { lines.visible = visible; },
    update(dt, cameraPosition) {
      if (!lines.visible) return;
      lines.position.set(cameraPosition.x, 0, cameraPosition.z);
      drops.forEach((drop, index) => {
        drop.y -= drop.speed * dt;
        drop.x += 1.6 * dt;
        if (drop.y < 0) {
          drop.y += height;
          drop.z = (drop.z + 34 + 11.3) % depth - 34;
        }
        if (drop.x > width / 2) drop.x -= width;
        positions.setXYZ(index * 2, drop.x, drop.y, drop.z);
        positions.setXYZ(index * 2 + 1, drop.x - 0.075, drop.y + drop.length, drop.z);
      });
      positions.needsUpdate = true;
    }
  };
}

export function createRunnerWeather(scene, lights, track) {
  const rain = createRain(scene);
  const moonSky = new THREE.Mesh(
    new THREE.SphereGeometry(150, 48, 24),
    new THREE.MeshBasicMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false
    })
  );
  moonSky.rotation.x = -0.18;
  moonSky.renderOrder = -100;
  moonSky.frustumCulled = false;
  moonSky.visible = false;
  scene.add(moonSky);

  let active;
  const textures = new Map();
  const loader = new THREE.TextureLoader();

  function showSky() {
    const texture = textures.get(active.sky);
    if (active.night && texture) {
      moonSky.material.map = texture;
      moonSky.material.needsUpdate = true;
    }
    moonSky.visible = Boolean(active.night && texture);
    scene.background = !active.night && texture ? texture : new THREE.Color(active.background);
  }

  for (const option of weatherOptions) {
    const url = new URL(`../../../../assets/art/${option.sky}`, import.meta.url);
    loader.load(url.href, texture => {
      if (!option.night) texture.mapping = THREE.EquirectangularReflectionMapping;
      textures.set(option.sky, texture);
      if (active === option) showSky();
    });
  }

  return {
    pick() {
      active = weatherOptions[Math.floor(Math.random() * weatherOptions.length)];
      const raining = Boolean(active.canRain && Math.random() < 0.5);
      lights.setLighting(active.lighting);
      const { color, near, far } = active.fog;
      scene.fog = raining ? new THREE.Fog(color, 17, 75) : new THREE.Fog(color, near, far);
      showSky();
      track.setNight(Boolean(active.night));
      rain.setVisible(raining);
    },
    hide() {
      active = undefined;
      moonSky.visible = false;
      track.setNight(false);
      rain.setVisible(false);
    },
    update(dt, cameraPosition) {
      rain.update(dt, cameraPosition);
      if (active?.night) {
        moonSky.position.copy(cameraPosition);
        track.updateFires(dt, cameraPosition.z);
      }
    }
  };
}
