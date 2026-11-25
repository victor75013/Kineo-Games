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
import { createAudioManager } from './audio/AudioManager.js';

export function createRunnerMode({ scene, camera, onHome }) {
  let isModeActive = false;
  let isAppearancePreview = false;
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
  const audio = createAudioManager();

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
      audio.playRun().catch(() => { });
    },
    onPause: () => {
      audio.pause().catch(() => { });
    },
    onResume: () => {
      audio.resume().catch(() => { });
    },
    onGameOver: () => {
      audio.stop().catch(() => { });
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

  // Play menu music when wardrobe opens
  window.addEventListener('runner-wardrobe-show', () => {
    if (isModeActive) {
      audio.playMenu().catch(() => { });
    }
  });

  function activate() {
    isModeActive = true;
    runnerLights.enable();
    audio.playMenu().catch(() => { });
  }

  function start() {
    isAppearancePreview = false;
    activate();
    runnerGame.start();
  }

  function deactivate() {
    isModeActive = false;
    isAppearancePreview = false;
    weatherPrepared = false;
    weather.hide();
    runnerLights.disable();
    audio.stop().catch(() => { });
  }

  function stop() {
    deactivate();
    runnerGame.stop();
  }

  function update(dt) {
    if (isModeActive) {
      runnerGame.update(dt);
      player.updateContactShadow(platforms.getGroundHeight(player.object.position.z, player.object.position.x));
      if (isAppearancePreview) updateRunnerAppearanceCamera(camera);
      else updateRunnerCamera(camera, player.object.position.x);
      weather.update(dt, camera.position);
    }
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
      audio.playMenu().catch(() => { });
    },
    playMenu() {
      audio.playMenu().catch(() => { });
    },
    stopAudio() {
      audio.stop().catch(() => { });
    },
    refreshOutfit: player.refreshOutfit,
    setAppearancePreview(visible) {
      isAppearancePreview = visible;
    },
    start,
    stop,
    update,
    isPlaying: () => runnerGame.isPlaying(),
    isActive: () => isModeActive,
    // Expose audio for external control if needed
    setMuted: audio.setMuted,
    getMuted: audio.getMuted
  };
}

