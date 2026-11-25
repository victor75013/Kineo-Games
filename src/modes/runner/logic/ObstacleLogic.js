/* --------------------------------------------------
   Fichier : src/modes/runner/logic/ObstacleLogic.js
   Rôle    : Apparition aléatoire, avancement et suppression des obstacles
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

import { RUNNER_CONFIG } from '../config/config.js';
import { createObstacleMaterials, buildObstacleMesh } from '../entities/ObstacleMesh.js';

export function createObstacleLogic(scene) {
  const obstacles = [];
  const materials = createObstacleMaterials();
  const nextVariant = { low: 0, high: 0, block: 0 };

  function makeObstacle(type, laneIdx) {
    const variant = nextVariant[type];
    const { mesh, hitbox } = buildObstacleMesh(type, materials, variant);
    nextVariant[type] = (variant + 1) % materials[type].length;
    mesh.position.set(RUNNER_CONFIG.lanes[laneIdx], 0, RUNNER_CONFIG.spawnZ);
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

    spawnRow(canSpawnInLane = () => true) {
      const types = ['low', 'high', 'block'];
      const lanes = RUNNER_CONFIG.lanes.map((_, index) => index)
        .filter(index => canSpawnInLane(RUNNER_CONFIG.lanes[index])).sort(() => Math.random() - 0.5);
      const count = Math.min(lanes.length, Math.random() < RUNNER_CONFIG.doubleSpawnChance ? 2 : 1);
      for (let i = 0; i < count; i++) {
        makeObstacle(types[Math.floor(Math.random() * types.length)], lanes[i]);
      }
    },

    update(distance) {
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const obstacle = obstacles[i];
        obstacle.previousZ = obstacle.mesh.position.z;
        obstacle.mesh.position.z += distance;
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

