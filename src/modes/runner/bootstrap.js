/* --------------------------------------------------
   Fichier : src/modes/runner/bootstrap.js
   Rôle    : Assemblage et initialisation autonome du mode Endless Runner
   Qui le modifie : Développeur Outils / Bootstrap Runner
-------------------------------------------------- */

import { setupRunnerLights } from './lights/lights.js';
import { createRunnerWeather } from './lights/RunnerWeather.js';
import { updateRunnerCamera, updateRunnerAppearanceCamera } from './camera/camera.js';
import { createTrackLogic } from './logic/TrackLogic.js';
import { createPlayerLogic } from './logic/PlayerLogic.js';
import { createObstacleLogic } from './logic/ObstacleLogic.js';
import { createCoinLogic } from './logic/CoinLogic.js';
import { createPlatformLogic } from './logic/PlatformLogic.js';
import { createEagleFlight } from './entities/EagleFlight.js';
import { createRunnerGame } from './logic/RunnerGame.js';
import { createHudRunner } from './ui/HudRunner.js';
import { createPauseScreen } from './ui/PauseScreen.js';
import { createGameOverScreen } from './ui/GameOverScreen.js';
import { registerRunnerInput } from './input/RunnerInput.js';

export function createRunnerMode({ scene, camera, onHome }) {
  let isModeActive = false;
  let isAppearancePreview = false;
  let turnElapsed = null;
  let weatherPrepared = false;

  const runnerLights = setupRunnerLights(scene);
  const track = createTrackLogic(scene);
  const weather = createRunnerWeather(scene, runnerLights, track);
  const player = createPlayerLogic(scene);
  const obstacles = createObstacleLogic(scene);
  const coins = createCoinLogic(scene);
  const platforms = createPlatformLogic(scene);
  const eagle = createEagleFlight(scene);
  const hud = createHudRunner();
  const pauseScreen = createPauseScreen();
  const gameOverScreen = createGameOverScreen();

  const runnerGame = createRunnerGame({
    track,
    player,
    obstacles,
    coins,
    platforms,
    eagle,
    hud,
    pauseScreen,
    gameOverScreen,
    onStart: () => {
      if (!weatherPrepared) weather.pick();
      weatherPrepared = false;
    },
    onHome: () => {
      deactivate();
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
  }

  function start() {
    isAppearancePreview = false;
    turnElapsed = null;
    runnerLights.setAppearanceFill(0);
    activate();
    runnerGame.start();
  }

  function deactivate() {
    isModeActive = false;
    isAppearancePreview = false;
    turnElapsed = null;
    weatherPrepared = false;
    weather.hide();
    runnerLights.disable();
  }

  function stop() {
    deactivate();
    runnerGame.stop();
  }

  function update(dt) {
    if (!isModeActive) return;

    if (turnElapsed !== null) {
      turnElapsed += dt;
      const progress = Math.min(1, turnElapsed / 0.58);
      const frame = progress < 0.14 ? 0 : progress < 0.35 ? 1 : progress < 0.67 ? 2 : 3;
      player.showAppearance(frame);
      updateRunnerAppearanceCamera(camera, progress);
      runnerLights.setAppearanceFill(1 - progress);
      if (progress === 1) start();
    } else {
      runnerGame.update(dt);
      if (isAppearancePreview) updateRunnerAppearanceCamera(camera);
      else updateRunnerCamera(camera, player.object.position.x);
    }
    player.updateContactShadow(platforms.getGroundHeight(player.object.position.z, player.object.position.x), dt);
    weather.update(dt, camera.position);
  }

  return {
    activate,
    preview() {
      activate();
      weather.pick();
      weatherPrepared = true;
      track.setVisible(true);
      player.reset();
      player.setVisible(true);
      updateRunnerCamera(camera, player.object.position.x);
    },
    refreshOutfit: player.refreshOutfit,
    setAppearancePreview(visible) {
      isAppearancePreview = visible;
      runnerLights.setAppearanceFill(Number(visible));
      if (visible) player.showAppearance(0);
      else player.reset();
    },
    startFromAppearance() {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        start();
        return;
      }
      isAppearancePreview = false;
      turnElapsed = 0;
    },
    start,
    stop,
    update,
    isPlaying: () => runnerGame.isPlaying(),
    isActive: () => isModeActive
  };
}

