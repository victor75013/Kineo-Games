/* --------------------------------------------------
   Fichier : src/modes/runner/logic/ObstacleLogic.js
   Rôle    : Apparition aléatoire, avancement et suppression des obstacles
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

import { RUNNER_CONFIG } from '../config/config.js';
import { createObstacleMaterials, buildObstacleMesh } from '../entities/ObstacleMesh.js';
import { buildRuinedObstacle } from '../entities/RuinedObstacleMesh.js';
import { buildThemedObstacle } from '../entities/ThemedObstacleMesh.js';

// getTheme gives the look of the surface obstacles ('snow', 'night', 'storm'),
// or nothing for the sunny originals. The tunnel uses 'sea'; ruins keep their own.
export function createObstacleLogic(scene, getTheme = () => null) {
  const obstacles = [];
  const surfaceMaterials = createObstacleMaterials();
  let tunnelMaterials;
  const nextVariant = { low: 0, high: 0, block: 0 };

  function makeObstacle(type, laneIdx, materials, z, sector, theme) {
    const variant = nextVariant[type] % (sector || theme ? 3 : materials[type].length);
    const { mesh, hitbox } = sector
      ? buildRuinedObstacle(type, sector, variant)
      : theme
        ? buildThemedObstacle(type, theme, variant)
        : buildObstacleMesh(type, materials, variant);
    nextVariant[type] = variant + 1;
    mesh.position.set(RUNNER_CONFIG.lanes[laneIdx], 0, z);
    scene.add(mesh);
    obstacles.push({ type, mesh, ...hitbox });
  }

  return {
    setVisible(visible) {
      obstacles.forEach(obstacle => { obstacle.mesh.visible = visible; });
    },

    reset() {
      obstacles.forEach(obstacle => scene.remove(obstacle.mesh));
      obstacles.length = 0;
    },

    spawnRow(canSpawnInLane = () => true, underwater = false, sector) {
      const types = ['low', 'high', 'block'];
      const materials = underwater ? (tunnelMaterials ??= createObstacleMaterials(true)) : surfaceMaterials;
      const z = underwater ? RUNNER_CONFIG.tunnelSpawnZ : RUNNER_CONFIG.spawnZ;
      const lanes = RUNNER_CONFIG.lanes.map((_, index) => index)
        .filter(index => canSpawnInLane(RUNNER_CONFIG.lanes[index])).sort(() => Math.random() - 0.5);
      const count = Math.min(lanes.length, Math.random() < RUNNER_CONFIG.doubleSpawnChance ? 2 : 1);
      // Under the water the tunnel has its own reef; ruins keep their debris.
      const theme = sector ? null : underwater ? 'sea' : getTheme(z);
      for (let i = 0; i < count; i++) {
        makeObstacle(types[Math.floor(Math.random() * types.length)], lanes[i], materials, z, sector, theme);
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
          scene.remove(obstacle.mesh);
          obstacles.splice(i, 1);
        }
      }
    },

    getActive() {
      return obstacles;
    }
  };
}

