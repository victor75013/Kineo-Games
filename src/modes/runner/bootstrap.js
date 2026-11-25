/* --------------------------------------------------
   Fichier : src/modes/runner/bootstrap.js
   Rôle    : Assemblage et initialisation autonome du mode Endless Runner
   Qui le modifie : Développeur Outils / Bootstrap Runner
-------------------------------------------------- */

import * as THREE from '../../core/three.js';
import { RUNNER_THEME } from './theme/theme.js';
import { setupRunnerLights } from './lights/lights.js';
import { updateRunnerCamera } from './camera/camera.js';
import { createTrackLogic } from './logic/TrackLogic.js';
import { createPlayerLogic } from './logic/PlayerLogic.js';
import { createObstacleLogic } from './logic/ObstacleLogic.js';
import { createCoinLogic } from './logic/CoinLogic.js';
import { createRunnerGame } from './logic/RunnerGame.js';
import { createHudRunner } from './ui/HudRunner.js';
import { createPauseScreen } from './ui/PauseScreen.js';
import { createGameOverScreen } from './ui/GameOverScreen.js';
import { registerRunnerInput } from './input/RunnerInput.js';

export function createRunnerMode({ scene, camera, onHome }) {
  let isModeActive = false;
  let horizonTexture;
  const horizonUrl = new URL('../../../assets/art/runner-horizon.png', import.meta.url);
  new THREE.TextureLoader().load(horizonUrl.href, texture => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    horizonTexture = texture;
    if (isModeActive) scene.background = texture;
  });

  const runnerLights = setupRunnerLights(scene);
  const track = createTrackLogic(scene);
  const player = createPlayerLogic(scene);
  const obstacles = createObstacleLogic(scene);
  const coins = createCoinLogic(scene);
  const hud = createHudRunner();
  const pauseScreen = createPauseScreen();
  const gameOverScreen = createGameOverScreen();

  const runnerGame = createRunnerGame({
    track,
    player,
    obstacles,
    coins,
    hud,
    pauseScreen,
    gameOverScreen,
    onHome: () => {
      isModeActive = false;
      runnerLights.disable();
      onHome();
    }
  });

  registerRunnerInput({
    isActive: () => isModeActive,
    isPlaying: () => runnerGame.isPlaying(),
    canQuickStart: () => runnerGame.canQuickStart(),
    onStart: () => runnerGame.start(),
    onLeft: () => player.moveLeft(),
    onRight: () => player.moveRight(),
    onJump: () => player.jump(),
    onSlide: () => player.slide()
  });

  function activate() {
    isModeActive = true;
    runnerLights.enable();
    scene.background = horizonTexture ?? new THREE.Color(RUNNER_THEME.background);
    scene.fog = new THREE.Fog(
      RUNNER_THEME.fog.color,
      RUNNER_THEME.fog.near,
      RUNNER_THEME.fog.far
    );
  }

  function start() {
    activate();
    runnerGame.start();
  }

  function stop() {
    isModeActive = false;
    runnerLights.disable();
    runnerGame.stop();
  }

  function update(dt) {
    if (runnerGame.isPlaying()) {
      runnerGame.update(dt);
    }
    if (isModeActive) {
      updateRunnerCamera(camera, player.object.position.x);
    }
  }

  return {
    activate,
    preview() {
      activate();
      track.setVisible(true);
      player.reset();
      player.setVisible(true);
      updateRunnerCamera(camera, player.object.position.x);
    },
    start,
    stop,
    update,
    isPlaying: () => runnerGame.isPlaying(),
    isActive: () => isModeActive
  };
}

