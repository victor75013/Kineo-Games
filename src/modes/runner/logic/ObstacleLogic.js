/* --------------------------------------------------
   Fichier : src/modes/runner/logic/ObstacleLogic.js
   Rôle    : Apparition aléatoire, avancement et suppression des obstacles
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

import { freezeLocalMatrix } from '../entities/SceneryGroup.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { createObstacleMaterials, buildObstacleMesh } from '../entities/ObstacleMesh.js';
import { buildRuinedObstacle } from '../entities/RuinedObstacleMesh.js';
import { buildThemedObstacle } from '../entities/ThemedObstacleMesh.js';

// getTheme gives the look of the surface obstacles ('snow', 'night', 'storm'),
// or nothing for the sunny originals. The tunnel uses 'sea'; ruins keep their own.
export function createObstacleLogic(scene, getTheme = () => null) {
  const obstacles = [];
  const surfaceMaterials = createObstacleMaterials();
  // One spare per variant, at most two complete sets of three types x three looks.
  const spares = new Map();
  const maxSpares = 18;
  const nextVariant = { low: 0, high: 0, block: 0 };

  function recycle(obstacle) {
    const { mesh, key } = obstacle;
    scene.remove(mesh);
    if (spares.has(key)) {
      mesh.userData.disposeHalo?.();
      return;
    }
    if (spares.size === maxSpares) {
      const oldest = spares.keys().next().value;
      spares.get(oldest).mesh.userData.disposeHalo?.();
      spares.delete(oldest);
    }
    spares.set(key, obstacle);
  }

  function build(type, sector, theme, variant, key) {
    const { mesh, hitbox } = sector
      ? buildRuinedObstacle(type, sector, variant)
      : theme
        ? buildThemedObstacle(type, theme, variant)
        : buildObstacleMesh(type, surfaceMaterials, variant);
    const top = mesh.userData.topCrate;
    if (!mesh.userData.animate) {
      mesh.traverse(part => {
        if (part !== mesh && part !== top) freezeLocalMatrix(part);
      });
    }
    return { type, key, mesh, ...hitbox, topPosition: top?.position.clone(), topRotation: top?.rotation.clone() };
  }

  function makeObstacle(type, laneIdx, z, sector, theme) {
    const variant = nextVariant[type] % (sector || theme ? 3 : surfaceMaterials[type].length);
    nextVariant[type] = variant + 1;
    const key = `${sector ?? theme ?? 'normal'}/${type}/${variant}`;
    const obstacle = spares.get(key) ?? build(type, sector, theme, variant, key);
    spares.delete(key);
    const { mesh } = obstacle;
    mesh.visible = true;
    mesh.rotation.x = 0;
    mesh.position.set(RUNNER_CONFIG.lanes[laneIdx], 0, z);
    obstacle.previousZ = z;
    const top = mesh.userData.topCrate;
    if (top) {
      top.position.copy(obstacle.topPosition);
      top.rotation.copy(obstacle.topRotation);
    }
    scene.add(mesh);
    obstacles.push(obstacle);
  }

  return {
    setVisible(visible) {
      obstacles.forEach(obstacle => { obstacle.mesh.visible = visible; });
    },

    reset() {
      obstacles.forEach(recycle);
      obstacles.length = 0;
    },

    spawnRow(canSpawnInLane = () => true, underwater = false, sector) {
      const types = ['low', 'high', 'block'];
      const z = underwater ? RUNNER_CONFIG.tunnelSpawnZ : RUNNER_CONFIG.spawnZ;
      const lanes = RUNNER_CONFIG.lanes.map((_, index) => index)
        .filter(index => canSpawnInLane(RUNNER_CONFIG.lanes[index])).sort(() => Math.random() - 0.5);
      const count = Math.min(lanes.length, Math.random() < RUNNER_CONFIG.doubleSpawnChance ? 2 : 1);
      // Under the water the tunnel has its own reef; ruins keep their debris.
      const theme = sector ? null : underwater ? 'sea' : getTheme();
      for (let i = 0; i < count; i++) {
        makeObstacle(types[Math.floor(Math.random() * types.length)], lanes[i], z, sector, theme);
      }
    },

    update(distance, heightAt) {
      const time = performance.now() / 1000;
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const obstacle = obstacles[i];
        obstacle.mesh.userData.animate?.(time);
        obstacle.previousZ = obstacle.mesh.position.z;
        obstacle.mesh.position.z += distance;
        obstacle.mesh.position.y = heightAt(obstacle.mesh.position.z);
        if (obstacle.mesh.position.z > RUNNER_CONFIG.despawnZ) {
          recycle(obstacle);
          obstacles.splice(i, 1);
        }
      }
    },

    getActive() {
      return obstacles;
    }
  };
}

