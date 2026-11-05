import * as THREE from '../core/three.js';
import { LANES, SPAWN_DIST, SPAWN_Z } from '../core/config.js';
import { THEME } from '../theme.js';

export function createObstacles(scene) {
  const obstacles = [];
  const matRed = new THREE.MeshLambertMaterial({ color: THEME.obstacles.low });
  const matOrange = new THREE.MeshLambertMaterial({ color: THEME.obstacles.high });
  const matDark = new THREE.MeshLambertMaterial({ color: THEME.obstacles.block });
  const matPost = new THREE.MeshLambertMaterial({ color: THEME.obstacles.post });
  const lowGeo = new THREE.BoxGeometry(2, 0.9, 0.8);
  const barGeo = new THREE.BoxGeometry(2.2, 0.8, 0.8);
  const postGeo = new THREE.BoxGeometry(0.15, 1.8, 0.15);
  const blockGeo = new THREE.BoxGeometry(2, 2.2, 1.2);

  function makeObstacle(type, laneIdx) {
    const group = new THREE.Group();
    let hitbox;

    if (type === 'low') {
      const mesh = new THREE.Mesh(lowGeo, matRed);
      mesh.position.y = 0.45;
      group.add(mesh);
      hitbox = { minY: 0, maxY: 0.9, hz: 0.4 };
    } else if (type === 'high') {
      const bar = new THREE.Mesh(barGeo, matOrange);
      bar.position.y = 1.4;
      group.add(bar);
      for (const x of [-1.05, 1.05]) {
        const post = new THREE.Mesh(postGeo, matPost);
        post.position.set(x, 0.9, 0);
        group.add(post);
      }
      hitbox = { minY: 1.0, maxY: 1.8, hz: 0.4 };
    } else {
      const mesh = new THREE.Mesh(blockGeo, matDark);
      mesh.position.y = 1.1;
      group.add(mesh);
      hitbox = { minY: 0, maxY: 2.2, hz: 0.6 };
    }

    group.position.set(LANES[laneIdx], 0, SPAWN_Z);
    scene.add(group);
    obstacles.push({ mesh: group, ...hitbox, hx: 1.0 });
  }

  return {
    setVisible(visible) {
      obstacles.forEach(obstacle => { obstacle.mesh.visible = visible; });
    },

    reset() {
      obstacles.forEach(obstacle => scene.remove(obstacle.mesh));
      obstacles.length = 0;
    },

    spawnRow() {
      const types = ['low', 'high', 'block'];
      const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
      const count = Math.random() < 0.4 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        makeObstacle(types[Math.floor(Math.random() * types.length)], lanes[i]);
      }
    },

    update(distance) {
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const obstacle = obstacles[i];
        obstacle.mesh.position.z += distance;
        if (obstacle.mesh.position.z > 10) {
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
