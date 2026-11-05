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
  let startCoaching = () => {};

  function start() {
    obstacles.reset();
    player.reset();
    speed = SPEED_START;
    time = 0;
    distance = 0;
    spawnTimer = 20;
    state = 'playing';
    track.setVisible(true);
    player.setVisible(true);
    obstacles.setVisible(true);
    hud.showPlaying();
  }

<<<<<<< HEAD
  function home(onCoachingStart) {
    if (onCoachingStart) startCoaching = onCoachingStart;
    obstacles.reset();
    player.reset();
    state = 'ready';
    track.setVisible(false);
    player.setVisible(false);
    obstacles.setVisible(false);
    hud.showHome(start, onCoachingStart);
=======
  function home() {
    obstacles.reset();
    player.reset();
    state = 'ready';
    hud.showHome(start);
>>>>>>> eb539da5da279133e47c69f33b8f331c84f89fc9
  }

  function gameOver() {
    state = 'over';
    const score = Math.floor(distance);
    if (score > best) {
      best = score;
      saveBestScore(best);
    }
<<<<<<< HEAD
    hud.showGameOver(score, best, start, () => home(startCoaching));
  }

  function pause() {
    if (state !== 'playing') return;
    state = 'paused';
    hud.showPaused(resume, start, () => home(startCoaching));
  }

  function resume() {
    if (state !== 'paused') return;
    state = 'playing';
    hud.showPlaying();
=======
    hud.showGameOver(score, best, start, home);
>>>>>>> eb539da5da279133e47c69f33b8f331c84f89fc9
  }

  return {
    start,
    home,
    pause,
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
