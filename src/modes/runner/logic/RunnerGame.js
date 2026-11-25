/* --------------------------------------------------
   Fichier : src/modes/runner/logic/RunnerGame.js
   Rôle    : Machine d'état du Runner (start, loop update, collisions, score, pause, game over)
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

import { RUNNER_CONFIG } from '../config/config.js';
import { checkPlayerObstacleCollision } from './CollisionLogic.js';
import { loadBestScore, saveBestScore } from '../../../core/storage.js';

export function createRunnerGame({ track, player, obstacles, coins, hud, pauseScreen, gameOverScreen, onHome }) {
  let state = 'ready';
  let speed = RUNNER_CONFIG.speedStart;
  let time = 0;
  let distance = 0;
  let gold = 0;
  let spawnTimer = RUNNER_CONFIG.initialSpawnTimer;
  let best = loadBestScore();

  const pauseButton = document.getElementById('pause-btn');

  function start() {
    obstacles.reset();
    coins.reset();
    player.reset();
    speed = RUNNER_CONFIG.speedStart;
    time = 0;
    distance = 0;
    gold = 0;
    spawnTimer = RUNNER_CONFIG.initialSpawnTimer;
    state = 'playing';

    track.setVisible(true);
    player.setVisible(true);
    obstacles.setVisible(true);
    hud.showScore(distance, gold);
    hud.setVisible(true);
    pauseScreen.hide();
    gameOverScreen.hide();
    pauseButton.style.display = 'block';
  }

  function pause() {
    if (state !== 'playing') return;
    state = 'paused';
    pauseButton.style.display = 'none';
    pauseScreen.show({
      onResume: resume,
      onRestart: start,
      onHome: goToHome
    });
  }

  function resume() {
    if (state !== 'paused') return;
    state = 'playing';
    pauseScreen.hide();
    pauseButton.style.display = 'block';
  }

  function gameOver() {
    state = 'over';
    pauseButton.style.display = 'none';
    const score = Math.floor(distance);
    if (score > best) {
      best = score;
      saveBestScore(best);
    }
    gameOverScreen.show({
      score,
      gold,
      bestScore: best,
      onRestart: start,
      onHome: goToHome
    });
  }

  function stop() {
    state = 'ready';
    obstacles.reset();
    coins.reset();
    player.reset();
    track.setVisible(false);
    player.setVisible(false);
    obstacles.setVisible(false);
    hud.setVisible(false);
    pauseButton.style.display = 'none';
    pauseScreen.hide();
    gameOverScreen.hide();
  }

  function goToHome() {
    stop();
    onHome();
  }

  pauseButton.onclick = pause;

  return {
    start,
    pause,
    resume,
    stop,
    handleHome: goToHome,

    isPlaying() {
      return state === 'playing';
    },

    canQuickStart() {
      return state === 'over';
    },

    update(dt) {
      time += dt;
      speed = Math.min(RUNNER_CONFIG.speedMax, RUNNER_CONFIG.speedStart + time * RUNNER_CONFIG.speedGain);
      distance += speed * dt;
      const dz = speed * dt;

      track.update(dz);
      player.update(dt);

      spawnTimer -= dz;
      if (spawnTimer <= 0) {
        obstacles.spawnRow();
        spawnTimer = RUNNER_CONFIG.spawnDistanceMin + Math.random() * (RUNNER_CONFIG.spawnDistanceMax - RUNNER_CONFIG.spawnDistanceMin);
      }

      obstacles.update(dz);

      const playerBox = player.getCollisionBox();
      const activeObstacles = obstacles.getActive();
      for (const obstacle of activeObstacles) {
        const obstacleBox = {
          x: obstacle.mesh.position.x,
          z: obstacle.mesh.position.z,
          minY: obstacle.minY,
          maxY: obstacle.maxY,
          hx: obstacle.hx,
          hz: obstacle.hz
        };
        if (checkPlayerObstacleCollision(playerBox, obstacleBox)) {
          gameOver();
          return;
        }
      }
      gold += coins.update(dt, dz, playerBox, activeObstacles);
      hud.showScore(distance, gold);
    }
  };
}

