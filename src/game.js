import { SPEED_GAIN, SPEED_MAX, SPEED_START, SPAWN_DIST } from './config.js';
import { intersects } from './collision.js';
import { loadBestScore, saveBestScore } from './storage.js';

export function createGame({ track, player, obstacles, hud }) {
  let state = 'ready';
  let speed = SPEED_START;
  let time = 0;
  let distance = 0;
  let spawnTimer = 20;
  let best = loadBestScore();

  function start() {
    obstacles.reset();
    player.reset();
    speed = SPEED_START;
    time = 0;
    distance = 0;
    spawnTimer = 20;
    state = 'playing';
    hud.showPlaying();
  }

  function home() {
    obstacles.reset();
    player.reset();
    state = 'ready';
    hud.showHome(start);
  }

  function gameOver() {
    state = 'over';
    const score = Math.floor(distance);
    if (score > best) {
      best = score;
      saveBestScore(best);
    }
    hud.showGameOver(score, best, start, home);
  }

  return {
    start,
    isPlaying() {
      return state === 'playing';
    },

    update(dt) {
      time += dt;
      speed = Math.min(SPEED_MAX, SPEED_START + time * SPEED_GAIN);
      distance += speed * dt;
      const dz = speed * dt;

      track.update(dz);
      player.update(dt);

      spawnTimer -= dz;
      if (spawnTimer <= 0) {
        obstacles.spawnRow();
        spawnTimer = SPAWN_DIST[0] + Math.random() * (SPAWN_DIST[1] - SPAWN_DIST[0]);
      }

      obstacles.update(dz);
      const playerBox = player.getCollisionBox();
      for (const obstacle of obstacles.getActive()) {
        const obstacleBox = {
          x: obstacle.mesh.position.x,
          z: obstacle.mesh.position.z,
          minY: obstacle.minY,
          maxY: obstacle.maxY,
          hx: obstacle.hx,
          hz: obstacle.hz
        };
        if (intersects(playerBox, obstacleBox)) {
          gameOver();
          return;
        }
      }
      hud.showScore(distance);
    }
  };
}
