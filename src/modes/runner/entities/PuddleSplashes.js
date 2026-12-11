import * as THREE from '../../../core/three.js';
import { applyTrackOffset } from './TrackOffset.js';

export function createPuddleSplashes(scene, heightAt, offsetAt) {
  const ringGeometry = new THREE.RingGeometry(0.87, 1, 24);
  ringGeometry.rotateX(-Math.PI / 2);
  const dropGeometry = new THREE.SphereGeometry(1, 5, 4);
  let next = 0;
  const splashes = Array.from({ length: 3 }, () => {
    const group = new THREE.Group();
    const ripple = new THREE.Mesh(ringGeometry, new THREE.MeshBasicMaterial({
      color: 0xc7e2eb, transparent: true, depthWrite: false
    }));
    const dropMaterial = new THREE.MeshBasicMaterial({ color: 0xb2d1dd, transparent: true, depthWrite: false });
    const drops = Array.from({ length: 9 }, () => new THREE.Mesh(dropGeometry, dropMaterial));
    ripple.position.y = 0.004;
    group.add(ripple, ...drops);
    group.visible = false;
    scene.add(group);
    return { group, ripple, drops, dropMaterial, height: 0, age: 0, reduced: false };
  });

  function draw({ group, ripple, drops, dropMaterial, height, age, reduced }) {
    const z = group.position.z;
    group.position.y = height + heightAt(z);
    applyTrackOffset(group, offsetAt);
    ripple.rotation.x = -Math.atan((heightAt(z + 0.1) - heightAt(z - 0.1)) / 0.2);
    const progress = age / 0.36;
    const radius = 0.09 + progress * 0.44;
    ripple.scale.set(radius, 1, radius * 0.76);
    ripple.material.opacity = 0.65 * (1 - progress);
    dropMaterial.opacity = 0.86 * (1 - progress);
    drops.forEach((drop, index) => {
      drop.visible = !reduced;
      const angle = index * 2.4;
      const reach = progress * (0.32 + (index % 4) * 0.085);
      const lift = 4 * progress * (1 - progress) * (0.18 + (index % 3) * 0.11);
      const size = 0.022 + (index % 3) * 0.007;
      drop.position.set(Math.cos(angle) * reach, 0.015 + lift, Math.sin(angle) * reach);
      drop.scale.set(size, size * (1.15 + 0.75 * (1 - progress)), size);
    });
    group.visible = true;
  }

  return {
    reset() {
      for (const { group } of splashes) group.visible = false;
    },
    spawn(x, y, z, reduced) {
      const splash = splashes[next];
      next = (next + 1) % splashes.length;
      splash.age = 0;
      splash.reduced = reduced;
      splash.height = y;
      splash.group.position.set(x, y, z);
      draw(splash);
    },
    update(distance, dt) {
      for (const splash of splashes) {
        if (!splash.group.visible) continue;
        splash.age += dt;
        splash.group.position.z += distance;
        if (splash.age >= 0.36) splash.group.visible = false;
        else draw(splash);
      }
    }
  };
}
