import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';

const palette = RUNNER_THEME.ruins.impact;
const timing = RUNNER_CONFIG.cityImpact;
const up = new THREE.Vector3(0, 1, 0);

function plumeTexture() {
  const canvas = document.createElement('canvas');
  const size = 96;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x * 2 / size - 1;
      const v = y * 2 / size - 1;
      const r = Math.hypot(u, v);
      const angle = Math.atan2(v, u);
      const scallops = 0.075 * Math.cos(angle * 5 + r * 9) + 0.047 * Math.sin(angle * 8 - r * 5);
      const layers = 0.80 + 0.15 * Math.sin(u * 18 + Math.sin(v * 12) * 2) * Math.cos(v * 22);
      const fade = 1 - THREE.MathUtils.smoothstep(r + scallops, 0.18, 0.95);
      const pixel = (y * size + x) * 4;
      image.data.set([255, 255, 255, Math.round(255 * fade * layers)], pixel);
    }
  }
  ctx.putImageData(image, 0, 0);
  return new THREE.CanvasTexture(canvas);
}

export function createRuinedImpact(onImpact) {
  const group = new THREE.Group();
  group.name = 'Distant city impact';
  const texture = plumeTexture();
  const sprite = (color, blending = THREE.NormalBlending) => new THREE.Sprite(new THREE.SpriteMaterial({
    color, map: texture, blending, transparent: true, depthWrite: false, fog: false
  }));
  const start = new THREE.Vector3();
  const end = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const projectile = new THREE.Group();
  projectile.name = 'Falling projectile';
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.39, 2.45, 10),
    new THREE.MeshBasicMaterial({ color: palette.shell, fog: false }));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.95, 10),
    new THREE.MeshBasicMaterial({ color: palette.trail, fog: false }));
  tip.position.y = 1.65;
  projectile.add(hull, tip);
  const flare = sprite(palette.core, THREE.AdditiveBlending);
  flare.position.y = -1.32;
  flare.scale.set(2.5, 2.5, 1);
  projectile.add(flare);
  const trail = Array.from({ length: 14 }, (_, i) => {
    const puff = sprite(i < 4 ? palette.flame : palette.trail, i < 4 ? THREE.AdditiveBlending : THREE.NormalBlending);
    puff.material.rotation = i * 0.91;
    return puff;
  });
  const blast = new THREE.Group();
  blast.name = 'Explosion above the rooftops';
  const flash = sprite(palette.core, THREE.AdditiveBlending);
  const afterglow = sprite(palette.flame, THREE.AdditiveBlending);
  const shockwave = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64),
    new THREE.MeshBasicMaterial({
      color: palette.core, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide
    }));
  shockwave.rotation.x = -Math.PI * 0.22;
  const blastLight = new THREE.PointLight(palette.flame, 0, 130, 1);
  const tongues = Array.from({ length: 12 }, (_, i) => {
    const cloud = sprite(i % 3 ? palette.flame : palette.core, THREE.AdditiveBlending);
    cloud.material.rotation = i * 0.82;
    return cloud;
  });
  const smoke = Array.from({ length: 12 }, (_, i) => {
    const cloud = sprite(palette.soot);
    cloud.material.rotation = i * 1.13;
    return cloud;
  });
  const sparks = Array.from({ length: 28 }, () => sprite(palette.flame, THREE.AdditiveBlending));
  blast.add(...smoke, afterglow, ...tongues, flash, shockwave, ...sparks);
  // Keep the light in the ruins even between impacts, with zero intensity.
  const effects = new THREE.Group();
  effects.add(...trail, projectile, blast);
  group.add(effects, blastLight);
  group.visible = false;
  let time = -timing.firstDelay;
  let active = false;

  function chooseLanding(side) {
    // Keep the fireball above the distant street wall so it reads in the chase camera.
    end.set(side * (13.5 + Math.random() * 4.5), 17.5, -89);
    start.set(end.x - side * 28, 62, -107);
    direction.copy(end).sub(start).normalize();
    projectile.quaternion.setFromUnitVectors(up, direction);
    blast.position.copy(end);
    blastLight.position.copy(end);
  }
  chooseLanding(-1);

  function restart() {
    time = -timing.firstDelay;
    group.visible = active;
    effects.visible = false;
    blastLight.intensity = 0;
    if (active) chooseLanding(Math.random() < 0.5 ? -1 : 1);
  }

  return {
    group,
    restart,
    setActive(enabled) {
      if (enabled === active) return;
      active = enabled;
      restart();
    },
    update(dt) {
      blastLight.intensity = 0;
      if (!active || dt <= 0) {
        effects.visible = false;
        return;
      }
      const previousTime = time;
      time += dt;
      if (previousTime < timing.descent && time >= timing.descent) onImpact?.();
      if (time > timing.descent + timing.aftermath) {
        time = -timing.minDelay - Math.random() * timing.delayVariation;
        chooseLanding(Math.random() < 0.5 ? -1 : 1);
      }
      effects.visible = time >= 0;
      if (!effects.visible) return;

      const progress = Math.min(1, time / timing.descent);
      const age = Math.max(0, time - timing.descent);
      projectile.visible = progress < 1;
      projectile.position.lerpVectors(start, end, progress);
      trail.forEach((puff, i) => {
        const lag = (i + 1) * 0.029;
        const position = progress - lag;
        puff.visible = position >= 0 && age < 1.42;
        const spread = lag + age * 0.45;
        puff.position.lerpVectors(start, end, Math.max(0, position));
        puff.position.x += Math.sin(i * 2.23) * spread * 2.4 + age * 1.5;
        puff.position.y += age * (1.3 + i * 0.09);
        const size = 1.05 + spread * 7.7;
        puff.scale.set(size, size, 1);
        puff.material.opacity = Math.max(0, (1 - lag * 1.25) * (1 - age / 1.42)) * (i < 4 ? 0.74 : 0.40);
      });

      blast.visible = progress >= 1;
      if (!blast.visible) return;
      const expansion = 1 - Math.exp(-age * 5);
      const glow = Math.exp(-age * 2.15);
      flash.material.opacity = 0.98 * Math.exp(-age * 8);
      flash.scale.setScalar(13 + expansion * 23);
      afterglow.scale.setScalar(16 + expansion * 29);
      afterglow.material.opacity = 0.38 * Math.exp(-age * 2.9);
      blastLight.intensity = 4.5 * Math.exp(-age * 7.5);
      shockwave.visible = age < 0.65;
      const waveRadius = 4 + age * 49;
      shockwave.scale.set(waveRadius, waveRadius * 0.78, 1);
      shockwave.material.opacity = 0.62 * Math.max(0, 1 - age / 0.65) ** 2;
      tongues.forEach((cloud, i) => {
        const angle = i * 2.3999;
        const radius = (4 + i * 0.49) * expansion;
        cloud.position.set(Math.cos(angle) * radius, 1.0 + Math.sin(angle) * radius * 0.67 + age * 3.2, Math.sin(angle) * radius * 0.25);
        cloud.scale.setScalar(4.9 + expansion * (9.1 + i * 0.45));
        cloud.material.opacity = (i % 3 ? 0.71 : 0.91) * glow;
      });
      smoke.forEach((cloud, i) => {
        const angle = i * 2.3999;
        const radius = expansion * (3.4 + i * 0.48);
        cloud.position.set(Math.cos(angle) * radius + age * 1.5, 2 + age * (3.1 + i * 0.43), Math.sin(angle) * radius * 0.56);
        cloud.scale.setScalar(3.8 + expansion * 5 + age * (2.2 + i * 0.14));
        cloud.material.opacity = Math.min(age * 2.4, 0.51) * (1 - age / timing.aftermath) ** 0.65;
      });
      sparks.forEach((spark, i) => {
        const angle = i * 2.3999;
        const radius = age * (8.5 + i % 5 * 2.7);
        spark.position.set(Math.cos(angle) * radius, age * (3.1 + i % 9 * 1.85) - age * age * 3.8, Math.sin(angle) * radius * 0.43);
        spark.scale.set(0.46, 0.64 + i % 3 * 0.19, 1);
        spark.material.opacity = Math.max(0, 0.88 - age * (0.50 + i % 5 * 0.16));
      });
    }
  };
}
