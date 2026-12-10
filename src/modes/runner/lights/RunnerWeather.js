import * as THREE from '../../../core/three.js';
import { RUNNER_THEME } from '../theme/theme.js';

const weatherOptions = {
  normal: {
    sky: 'runner-horizon.png',
    background: RUNNER_THEME.background,
    fog: RUNNER_THEME.fog
  },
  overcast: {
    sky: 'runner-horizon-overcast.jpg',
    canRain: true,
    background: 0x7d898d,
    fog: { color: 0x7d8986, near: 23, far: 94 },
    lighting: {
      hemisphere: { sky: 0xe0e8ec, ground: 0x737872, intensity: 0.98 },
      directional: { color: 0xd7e0e9, intensity: 0.34, shadows: false }
    }
  },
  night: {
    sky: 'runner-horizon-night-small-moon.jpg',
    background: 0x142848,
    fog: { color: 0x213c51, near: 19, far: 88 },
    lighting: {
      hemisphere: { sky: 0x7b9bd2, ground: 0x414e54, intensity: 0.63 },
      directional: { color: 0xa9c7f4, intensity: 0.44, position: [14, 25, -28] }
    },
    night: true
  },
  underwater: RUNNER_THEME.tunnel,
  snow: {
    sky: 'runner-horizon-snow.jpg',
    snow: true,
    background: 0xa6bdce,
    fog: { color: 0xa8bdce, near: 19, far: 88 },
    lighting: {
      hemisphere: { sky: 0xe3edf5, ground: 0xa1b6c3, intensity: 0.88 },
      directional: { color: 0xd6e5ff, intensity: 0.38, shadows: false }
    }
  }
};

function createSnowfall(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(0.58, '#fff');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 32, 32);

  const flakeCount = 420;
  const flakes = Array.from({ length: flakeCount }, () => ({
    x: Math.random() * 30 - 15,
    y: Math.random() * 14,
    z: Math.random() * 38 - 32,
    speed: 0.7 + Math.random() * 1.1,
    phase: Math.random() * Math.PI * 2
  }));
  const positions = new THREE.BufferAttribute(new Float32Array(flakeCount * 3), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions);
  const snow = new THREE.Points(geometry, new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(canvas), color: 0xf6fbff, size: 0.14,
    transparent: true, opacity: 0.86, depthWrite: false
  }));
  snow.visible = false;
  snow.frustumCulled = false;
  scene.add(snow);
  let time = 0;

  return {
    setVisible(visible) { snow.visible = visible; },
    update(dt, cameraPosition) {
      if (!snow.visible) return;
      time += dt;
      snow.position.set(cameraPosition.x, 0, cameraPosition.z);
      flakes.forEach((flake, index) => {
        flake.y -= flake.speed * dt;
        if (flake.y < 0) {
          flake.y += 14;
          flake.z = (flake.z + 32 + 12.3) % 38 - 32;
        }
        positions.setXYZ(index, flake.x + Math.sin(time * 0.85 + flake.phase) * 0.55, flake.y, flake.z);
      });
      positions.needsUpdate = true;
    }
  };
}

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
  const snow = createSnowfall(scene);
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
  let surfaceWeather;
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

  for (const option of Object.values(weatherOptions)) {
    if (!option.sky) continue;
    const url = new URL(`../../../../assets/art/${option.sky}`, import.meta.url);
    loader.load(url.href, texture => {
      if (!option.night) texture.mapping = THREE.EquirectangularReflectionMapping;
      textures.set(option.sky, texture);
      if (active === option) showSky();
    });
  }

  function applyWeather(option, raining) {
    active = option;
    lights.setLighting(active.lighting);
    const { color, near, far } = active.fog;
    scene.fog = raining ? new THREE.Fog(color, 17, 75) : new THREE.Fog(color, near, far);
    showSky();
    track.setNight(Boolean(active.night));
    rain.setVisible(raining);
    track.setRain(raining);
    track.setSnow(Boolean(active.snow));
    snow.setVisible(Boolean(active.snow));
    track.setSunny(active === weatherOptions.normal);
  }

  return {
    pick(selection) {
      const option = weatherOptions[selection] ?? weatherOptions.normal;
      const raining = Boolean(option.canRain && Math.random() < 0.5);
      if (option !== weatherOptions.underwater) surfaceWeather = { option, raining };
      applyWeather(option, raining);
    },
    restoreSurface() {
      if (surfaceWeather) applyWeather(surfaceWeather.option, surfaceWeather.raining);
    },
    hide() {
      active = undefined;
      moonSky.visible = false;
      track.setNight(false);
      rain.setVisible(false);
      track.setRain(false);
      track.setSnow(false);
      snow.setVisible(false);
      track.setSunny(false);
    },
    update(dt, cameraPosition) {
      rain.update(dt, cameraPosition);
      snow.update(dt, cameraPosition);
      if (active?.night) {
        moonSky.position.copy(cameraPosition);
        track.updateFires(dt, cameraPosition.z);
      }
    }
  };
}
