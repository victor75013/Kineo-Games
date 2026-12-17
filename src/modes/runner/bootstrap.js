/* --------------------------------------------------
   Fichier : src/modes/runner/bootstrap.js
   Rôle    : Assemblage et initialisation autonome du mode Endless Runner
   Qui le modifie : Développeur Outils / Bootstrap Runner
-------------------------------------------------- */

import * as THREE from '../../core/three.js';
import { setupRunnerLights } from './lights/lights.js';
import { createRunnerWeather } from './lights/RunnerWeather.js';
import { MOUTH, doorway } from './logic/Passage.js';
import { TURN_SECONDS, setRunnerFraming, updateRunnerCamera, updateRunnerAppearanceCamera } from './camera/camera.js';
import { createTrackLogic } from './logic/TrackLogic.js';
import { createPlayerLogic } from './logic/PlayerLogic.js';
import { createObstacleLogic } from './logic/ObstacleLogic.js';
import { createCoinLogic } from './logic/CoinLogic.js';
import { createPlatformLogic } from './logic/PlatformLogic.js';
import { createRunnerArch } from './entities/RunnerArch.js';
import { createRuinedArch } from './entities/RuinedScenery.js';
import { RUNNER_THEME } from './theme/theme.js';
import { RUNNER_CONFIG } from './config/config.js';
import { createEagleFlight } from './entities/EagleFlight.js';
import { applyTrackOffset } from './entities/TrackOffset.js';
import { createRunnerGame } from './logic/RunnerGame.js';
import { createHudRunner } from './ui/HudRunner.js';
import { registerRunnerInput } from './input/RunnerInput.js';
import { createAudioManager } from './audio/AudioManager.js';
import { getRunnerCharacter, RUNNER_CHARACTERS } from './theme/wardrobe.js';

export function createRunnerMode({ scene, camera, renderer, pauseScreen, getImuSample, subscribeImu, onResult, onHome }) {
  let isModeActive = false;
  let isAppearancePreview = false;
  let turnElapsed = null;
  let previewTime = 0;
  let gestureTime = 0;
  const reducedPreview = window.matchMedia('(prefers-reduced-motion: reduce)');
  // The starting segment extends to z=15. Frame its gate from just inside the track.
  const gate = createRunnerArch(0, RUNNER_CONFIG.trackWidth);
  const entryGate = new THREE.Group();
  entryGate.position.z = RUNNER_CONFIG.previewGateZ;
  entryGate.visible = false;
  entryGate.add(gate);
  scene.add(entryGate);
  let ruinedGate;
  const approachSeconds = 3.05;
  let approach = 1;
  let entry = null;
  let weatherPrepared = false;
  let selectedWeather = 'normal';

  const runnerLights = setupRunnerLights(scene);
  const outgoingScene = document.createElement('canvas');
  outgoingScene.className = 'runner-scene-fade';
  outgoingScene.setAttribute('aria-hidden', 'true');
  const outgoingContext = outgoingScene.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let sceneFade;
  let portalOverlay=false;

  function clearSceneFade() {
    portalOverlay=false;
    outgoingScene.style.maskImage = "";
    outgoingScene.style.transform=outgoingScene.style.opacity="";
    sceneFade?.cancel();
    sceneFade = undefined;
    outgoingScene.remove();
    outgoingScene.width = 0;
  }

  function fadeScene(portal = false) {
    if (reducedMotion.matches || !outgoingContext) return;
    clearSceneFade();
    const canvas = renderer.domElement;
    outgoingScene.width = canvas.width;
    outgoingScene.height = canvas.height;
    // Keep only the old scenery. A baked copy of the runner would leave a
    // second silhouette when turning into a doorway at the last moment.
    const visible = player.object.visible;
    if (portal) player.object.visible = false;
    try {
      renderer.render(scene, camera);
      outgoingContext.drawImage(canvas, 0, 0);
    } finally {
      player.object.visible = visible;
    }
    document.body.prepend(outgoingScene);
    portalOverlay = portal;
    if (portal) return;
    sceneFade = outgoingScene.animate({opacity:[1,0]}, {duration:260,easing:'ease-out'});
    sceneFade.onfinish = clearSceneFade;
  }
  function updatePortalOverlay() {
    const {scale,opacity} = doorway(track.passage()?.s ?? 4);
    if (!opacity) return clearSceneFade();
    camera.updateMatrixWorld();
    const center = player.object.position.clone();
    center.y += .97;
    center.project(camera);
    const x = (1+center.x)*.5, y = (1-center.y)*.5;
    const r = outgoingScene.clientHeight*.22;
    // Mask the original capture each frame so the fade is independent of FPS.
    outgoingScene.style.maskImage = `radial-gradient(circle at ${x*100}% ${y*100}%, transparent ${r*.77}px, black ${r*1.34}px)`;
    outgoingScene.style.transformOrigin=(x*100)+'% '+(y*100)+'%';
    outgoingScene.style.transform='scale('+scale+')';
    outgoingScene.style.opacity=String(opacity);
  }

  const track = createTrackLogic(scene, () => fadeScene(true));
  const surfaceWeather = () => track.isRuined() ? 'ruins' : selectedWeather;
  const weather = createRunnerWeather(scene, runnerLights, track, () => {
    if (runnerGame.isPlaying()) playSfx('missileImpact');
  });
  const player = createPlayerLogic(scene);
  const obstacles = createObstacleLogic(scene, () => weather.surfaceTheme());
  const coins = createCoinLogic(scene);
  const platforms = createPlatformLogic(scene, () => weather.surfaceTheme());
  const eagle = createEagleFlight(scene, camera, track.heightAt);
  const hud = createHudRunner();
  subscribeImu?.(({ status }) => hud.setSensorConnected(status === 'connected'));
  const audio = createAudioManager();
  let ruinsAmbienceSector;
  let ruinsAmbienceDelay = 0;
  let ruinsFireDelay = 0;

  function playSfx(name, strength) {
    return audio.playSfx(name, strength).catch(error => {
      console.warn(`[Runner Audio] Impossible de lire l'effet "${name}".`, error);
    });
  }

  function updateRuinsAmbience(dt) {
    const sector = runnerGame.isPlaying() && !track.isUnderwater() ? track.ruinedSectorAt(0) : undefined;
    if (!sector) {
      ruinsAmbienceSector = undefined;
      ruinsAmbienceDelay = 0;
      ruinsFireDelay = 0;
      return;
    }
    ruinsAmbienceDelay -= dt;
    if (sector !== ruinsAmbienceSector || ruinsAmbienceDelay <= 0) {
      ruinsAmbienceSector = sector;
      const forest = sector === 'forest';
      playSfx(forest ? 'ruinsWind' : 'ruinsMetal');
      ruinsAmbienceDelay = forest ? 2.4 : 4.1 + Math.random() * 1.6;
    }
    ruinsFireDelay -= dt;
    if (ruinsFireDelay <= 0) {
      const proximity = track.ruinedFireProximity(player.object.position);
      if (proximity > 0.18) {
        playSfx('ruinsFire', proximity);
        ruinsFireDelay = 1.75;
      }
    }
  }

  function characterVoice() {
    return RUNNER_CHARACTERS[getRunnerCharacter()].sprite === 1 ? 'Female' : 'Male';
  }

  const runnerGame = createRunnerGame({
    track,
    player,
    obstacles,
    coins,
    platforms,
    eagle,
    hud,
    pauseScreen,
    onStart: () => {
      resetImuInput();
      hud.setFpsVisible(true);
      clearSceneFade();
      if (!weatherPrepared) weather.pick(surfaceWeather());
      weatherPrepared = false;
      audio.stopSfx();
      const ruined = track.isRuined();
      if (ruined) weather.restartImpact();
      audio.playRun(ruined).catch(() => { });
    },
    onCoinCollected: () => playSfx('coin'),
    onImpact: ({ type }) => {
      if (type === 'water') {
        playSfx('waterSplash');
        playSfx(`fallWater${characterVoice()}`);
      } else {
        playSfx(`collision${characterVoice()}`);
        if (type === 'obstacle') playSfx('fallImpact');
      }
    },
    onEnvironmentChange(underwater) {
      if (underwater) weather.enterTunnel();
      else weather.restoreSurface();
    },
    onPause: () => {
      resetImuInput();
      hud.setFpsVisible(false);
      audio.pause().catch(() => { });
    },
    onResume: () => {
      hud.setFpsVisible(true);
      audio.resume().catch(() => { });
    },
    onGameOver: result => {
      if (track.isRuined()) audio.stop().catch(() => { });
      fadeScene();
      runnerGame.stop();
      preview(false, true);
      onResult(result);
      hud.setFpsVisible(false);
      playSfx('gameOver');
      if (!track.isRuined()) audio.playDefeat().catch(() => { });
    },
    onHome: () => {
      deactivate();
      onHome();
    }
  });

  const { updateImuInput, resetImuInput } = registerRunnerInput({
    isGrounded: () => player.getCollisionBox().grounded,
    getImuSample,
    isActive: () => isModeActive,
    isPlaying: () => runnerGame.isPlaying() && !(track.passage()?.s < MOUTH),
    onLeft: () => player.moveLeft(),
    onRight: () => player.moveRight(),
    onJump: () => {
      if (player.jump()) playSfx(`jump${characterVoice()}`);
    },
    onSlide: () => player.slide()
  });

  // Play menu music when wardrobe opens
  window.addEventListener('runner-wardrobe-show', () => {
    if (isModeActive) {
      if (!track.isRuined()) audio.playMenu().catch(() => { });
    }
  });

  function activate() {
    isModeActive = true;
    runnerLights.enable();
    if (!track.isRuined()) audio.playMenu().catch(() => { });
  }

  function previewLight(strength) {
    runnerLights.setAppearanceFill(strength * (track.isRuined() || selectedWeather === 'night' ? 1.35 : 1));
  }

  function start() {
    isAppearancePreview = false;
    turnElapsed = null;
    runnerLights.setAppearanceFill(0);
    activate();
    runnerGame.start();
  }

  function deactivate() {
    setRunnerFraming(camera);
    hud.setFpsVisible(false);
    clearSceneFade();
    isModeActive = false;
    resetImuInput();
    isAppearancePreview = false;
    turnElapsed = null;
    approach = 1;
    entryGate.visible = false;
    entry?.finish();
    entry = null;
    weatherPrepared = false;
    weather.hide();
    runnerLights.disable();
    audio.stop().catch(() => { });
  }

  function stop() {
    deactivate();
    runnerGame.stop();
  }

  function update(dt, frameTime) {
    updateImuInput();
    if (runnerGame.isPaused()) return;
    if (isModeActive) {
      hud.updateFps(frameTime);
      if (turnElapsed !== null) {
        turnElapsed += dt;
        const progress = Math.min(1, turnElapsed / TURN_SECONDS);
        player.greet(gestureTime, turnElapsed);
        updateRunnerAppearanceCamera(camera, progress, 1, previewTime + turnElapsed);
        previewLight(1 - progress);
        if (progress === 1) start();
      } else {
        runnerGame.update(dt);
        if (entry) {
          entry.elapsed += dt;
          approach = Math.min(entry.elapsed / approachSeconds, 1);
          if (approach === 1) {
            entryGate.visible = false;
            entry.finish();
            entry = null;
          }
        }
        if (isAppearancePreview) {
          if (entry || approach < 1) {
            previewTime = (approach - 1) * approachSeconds;
          } else {
            previewTime += dt;
            gestureTime += dt;
          }
          player.greet(reducedPreview.matches ? 0 : gestureTime);
          updateRunnerAppearanceCamera(camera, 0, approach, reducedPreview.matches ? null : previewTime);
        } else updateRunnerCamera(camera, player.object.position.x, track.heightAt, track.offsetAt, dt, runnerGame.flightTime(), track.passage(), track.approach());
      }
      if (portalOverlay && runnerGame.isPlaying()) updatePortalOverlay();
      applyTrackOffset(player.object, track.offsetAt);
      for (const { mesh } of obstacles.getActive()) applyTrackOffset(mesh, track.offsetAt);
      const { x, z } = player.object.position;
      const groundY = platforms.getGroundHeight(z, x) + track.heightAt(z);
      player.updateContactShadow(groundY, dt, (track.heightAt(z + 0.4) - track.heightAt(z - 0.4)) / 0.8);
      weather.update(dt, camera);
      updateRuinsAmbience(dt);
      track.prepareCrossing(prepareTunnelMaterials);
      if (runnerGame.isPlaying() && scene.fog) track.cullBehindFog(camera.position.z, scene.fog.far, camera, runnerLights.sun);
    }
  }

  // Compile one material at a time with the destination lights and fog.
  // Never reparent the actual scenery or change the current camera view.
  function* prepareTunnelMaterials(tunnel, entrance) {
    const target = new THREE.Scene();
    const { lighting, fog } = RUNNER_THEME.tunnel;
    target.fog = new THREE.Fog(fog.color, fog.near, fog.far);
    const lights = setupRunnerLights(target);
    lights.setLighting(lighting);
    lights.enable();
    const samples = new Map();
    function collect(object) {
      if (!object.material) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        const key = material.id + (object.isInstancedMesh ? '/instances' : '/single');
        if (!samples.has(key)) samples.set(key, { object, material });
      }
    }
    entrance?.traverse(collect);
    const pickups = new THREE.Group();
    platforms.prepareMaterials(pickups, true);
    coins.prepareMaterials(pickups);
    pickups.traverse(collect);
    tunnel.traverse(collect);
    for (const { object, material } of samples.values()) {
      const sample = object.isInstancedMesh
        ? new THREE.InstancedMesh(object.geometry, material, 1)
        : new THREE.Mesh(object.geometry, material);
      if (object.isInstancedMesh) sample.instanceColor = object.instanceColor;
      target.add(sample);
      renderer.compile(target, camera);
      target.remove(sample);
      yield;
    }
  }

  let preparationPending = false;
  function scheduleRacePreparation() {
    if (preparationPending || !isAppearancePreview) return;
    preparationPending = true;
    const prepare = () => {
      preparationPending = false;
      if (!isAppearancePreview || !isModeActive || renderer.getContext().isContextLost()) return;
      // Three r128 compiles hidden descendants too. Limit the warm-up to
      // materials that first appear during play, using the current lighting.
      const preparation = new THREE.Scene();
      preparation.fog = scene.fog;
      scene.traverseVisible(object => {
        if (object.isLight && object.layers.test(camera.layers)) preparation.add(object.clone(false));
      });
      player.prepareActions(renderer, preparation);
      coins.prepareMaterials(preparation);
      if (!track.isRuined()) {
        eagle.prepareMaterials(preparation);
        platforms.prepareMaterials(preparation);
      }
      renderer.compile(preparation, camera);
    };
    if (window.requestIdleCallback) window.requestIdleCallback(prepare, { timeout: 500 });
    else window.setTimeout(prepare, 0);
  }

  function preview(approaching = false, result = false) {
    if (!result) {
      const ruined = Math.random() < RUNNER_CONFIG.ruinedLandscapeChance;
      track.setRuined(ruined);
      if (ruined) audio.stop(true).catch(() => { });
      window.dispatchEvent(new CustomEvent('runner-landscape-change', { detail: { ruined } }));
      activate();
    }
    weather.pick(surfaceWeather());
    if (!result) track.reset();
    weatherPrepared = true;
    track.setVisible(true);
    player.reset();
    player.setVisible(true);
    isAppearancePreview = true;
    previewTime = approaching ? -approachSeconds : 0;
    gestureTime = 0;
    player.greet(0);
    previewLight(1);
    approach = approaching ? 0 : 1;
    const ruined = track.isRuined();
    if (approaching && ruined && !ruinedGate) {
      ruinedGate = createRuinedArch(RUNNER_CONFIG.trackWidth, 0);
      entryGate.add(ruinedGate);
    }
    gate.visible = !ruined;
    gate.userData.snowLayer.visible = surfaceWeather() === 'snow';
    if (ruinedGate) ruinedGate.visible = ruined;
    entryGate.visible = approaching;
    updateRunnerAppearanceCamera(camera, 0, approach);
    scheduleRacePreparation();
  }

  return {
    activate,
    preview,
    enterPreview() {
      return new Promise(finish => {
        entry = { elapsed: 0, finish };
      });
    },
    playMenu() {
      audio.playMenu().catch(() => { });
    },
    stopAudio() {
      audio.stop().catch(() => { });
    },
    playStartTransition() {
      if (!track.isRuined()) return playSfx('transition');
    },
    refreshOutfit() {
      player.refreshOutfit();
      if (isAppearancePreview) {
        gestureTime = 0;
        if (!reducedPreview.matches) player.greet(0);
        scheduleRacePreparation();
      }
    },
    selectWeather(selection) {
      if (track.isRuined()) return;
      selectedWeather = selection;
      if (isAppearancePreview) previewLight(1);
      weather.pick(selectedWeather);
      scheduleRacePreparation();
      weatherPrepared = true;
    },
    startFromAppearance() {
      if (reducedPreview.matches) {
        start();
        return;
      }
      isAppearancePreview = false;
      turnElapsed = 0;
    },
    start,
    stop,
    pause: runnerGame.pause,
    resume: runnerGame.resume,
    update,
    isPaused: runnerGame.isPaused,
    isPlaying: () => runnerGame.isPlaying(),
    isActive: () => isModeActive,
    // Expose audio for external control if needed
    setMuted: audio.setMuted,
    getMuted: audio.getMuted,
    setMusicVolume: audio.setMusicVolume,
    setSfxVolume: audio.setSfxVolume
  };
}

