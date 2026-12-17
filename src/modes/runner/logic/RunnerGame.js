/* --------------------------------------------------
   Fichier : src/modes/runner/logic/RunnerGame.js
   Rôle    : Machine d'état du Runner (start, loop update, collisions, score, pause, game over)
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { checkMovingObstacleCollision, checkPlayerObstacleCollision } from './CollisionLogic.js';
import { saveRunnerScore } from '../../../core/storage.js';
import { getRunnerCharacter, RUNNER_CHARACTERS } from '../theme/wardrobe.js';
import { LEVEL, advanceRamp } from './Passage.js';
import { riverFall } from './RunnerMotion.js';
import { calculateRunnerScore } from './RunnerScore.js';

function easePhase(progress, start, end) {
  const t = Math.max(0, Math.min((progress - start) / (end - start), 1));
  return t * t * (3 - 2 * t);
}

// Integral of a smoothstep acceleration. The world, score and spawn clock
// travel exactly the same distance at every frame rate.
export function launchDistance(seconds) {
  const duration = 1.35;
  const t = Math.min(1, seconds / duration);
  return RUNNER_CONFIG.speedStart * (duration * t ** 3 * (1 - .5 * t) + Math.max(0, seconds - duration));
}

export function createRunnerGame({
  track,
  player,
  obstacles,
  coins,
  platforms,
  eagle,
  hud,
  pauseScreen,
  onStart,
  onCoinCollected,
  onImpact,
  onEnvironmentChange,
  onPause,
  onResume,
  onGameOver,
  onHome
}) {
  let state = 'ready';
  let distance = 0;
  let launchTime = 0;
  let gold = 0;
  let spawnTimer = RUNNER_CONFIG.initialSpawnTimer;
  let character;
  let crash = null;
  let kangarooStumble = null;
  const previousReapers = new Map();
  const previousBox = {};
  const playerBox = {};
  const obstacleBox = { x: 0, z: 0, minY: 0, maxY: 0, hx: 0, hz: 0 };
  const reaperCurrentPos = new THREE.Vector3();

  const pauseButton = document.getElementById('pause-btn');
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const groundHeightAt = x => platforms.getGroundHeight(0, x);
  const deckCenterAt = x => platforms.getDeckCenter(0, x);
  const blocksPlatformBetween = (minZ, maxZ) =>
    track.blocksSpawnBetween(minZ, maxZ) || track.hasGradeOrBendBetween(minZ, maxZ);

  function start() {
    onStart();
    obstacles.reset();
    coins.reset();
    platforms.reset();
    platforms.setUnderwater(false, track.isRuined());
    eagle.reset();
    player.reset();
    track.reset();
    distance = 0;
    launchTime = 0;
    gold = 0;
    character = RUNNER_CHARACTERS[getRunnerCharacter()].name;
    crash = null;
    kangarooStumble = null;
    spawnTimer = RUNNER_CONFIG.initialSpawnTimer;
    state = 'playing';

    track.setVisible(true);
    player.setVisible(true);
    obstacles.setVisible(true);
    hud.showScore(distance, gold);
    hud.setVisible(true);
    pauseScreen.hide();
    pauseButton.style.display = 'block';
    if (document.hidden || !document.hasFocus()) pause();
  }

  function pause() {
    if (state !== 'playing') return;
    state = 'paused';
    pauseButton.style.display = 'none';
    onPause?.();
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
    onResume?.();
  }

  function gameOver() {
    state = 'over';
    pauseButton.style.display = 'none';
    const score = calculateRunnerScore(distance, gold);
    saveRunnerScore(score, character);
    onGameOver({ score, distance: Math.floor(distance), gold });
  }

  function beginCrash(obstacle, playerHalfDepth, currentZ) {
    const { x, y, z } = player.object.position;
    const side = Math.sign(x - obstacle.mesh.position.x) || (x > 0 ? -1 : 1);
    const obstacleZ = obstacle.segment ? currentZ : Math.min(currentZ, -obstacle.hz - playerHalfDepth);
    if (!obstacle.segment) obstacle.mesh.position.z = obstacleZ;
    crash = { obstacle, elapsed: 0, x, y, z, side, obstacleZ, playerHalfDepth };
    onImpact?.({ type: 'obstacle' });
    showCrash();
  }

  function beginPlatformStumble({ direction, returnLane }) {
    const { x, y, z } = player.object.position;
    const safeX = RUNNER_CONFIG.lanes[returnLane];
    const safeY = platforms.getGroundHeight(z, safeX);
    crash = { elapsed: 0, x, y, z, safeX, safeY, direction, returnLane };
    onImpact?.({ type: 'platform' });
    showCrash();
  }

  function showCrash() {
    state = 'crashing';
    pauseButton.style.display = 'none';
    hud.showScore(distance, gold);
    updateCrash(0);
  }

  function updateKangarooStumble(dt) {
    const duration = 0.48;
    const { direction, stopZ, letPass } = kangarooStumble;
    const step = Math.min(dt, duration - kangarooStumble.elapsed);
    kangarooStumble.elapsed += step;
    const { elapsed } = kangarooStumble;
    const settle = easePhase(elapsed, 0.30, duration);
    const recoil = reducedMotion?.matches ? 0 : 0.32 * Math.sin(Math.PI * easePhase(elapsed, 0, 0.30));
    const previousZ = player.object.position.z;
    player.object.position.z = elapsed === duration ? 0 : stopZ * (1 - settle) + recoil;
    player.object.position.y += track.heightAt(player.object.position.z) - track.heightAt(previousZ);
    if (!reducedMotion?.matches) player.showKangarooStumble(elapsed, direction);
    letPass(step);
    if (elapsed === duration) {
      kangarooStumble = null;
    }
  }

  function updateCrash(dt) {
    crash.elapsed += dt;
    if (crash.reaper) {
      if (reducedMotion?.matches) {
        gameOver();
        return;
      }
      const { reaper, head, elapsed, side } = crash;
      const grabTime = 0.22;
      const release = easePhase(elapsed, grabTime, 0.56);
      const fall = easePhase(elapsed, grabTime, 0.77);
      if (elapsed < grabTime) {
        const reach = easePhase(elapsed, 0, grabTime);
        reaper.grab(reaper.position().lerp(head, 0.55 + reach * 0.45));
      } else {
        const target = head.clone();
        target.x += side * release * 0.37;
        target.y += release * 0.52;
        const hand = reaper.grab(target);
        player.showReaperDefeat(target.lerp(hand, release), fall, -side);
      }
      if (elapsed >= 0.88) gameOver();
      return;
    }
    if (crash.water) {
      const progress = reducedMotion?.matches ? 1 : Math.min(crash.elapsed / 0.72, 1);
      const fall = riverFall(progress * .72, crash.y, crash.x < 0 ? -1 : 1);
      player.showWaterFall(fall.frame, fall.lean);
      player.object.position.set(crash.x, fall.y, crash.z + fall.dz);
      if (progress === 1) {
        player.setVisible(false);
        gameOver();
      }
      return;
    }
    const platformStumble = !crash.obstacle;
    const carCrash = crash.obstacle?.type === 'car';
    const duration = platformStumble ? 0.32 : carCrash ? 0.92 : 0.8;
    const progress = Math.min(crash.elapsed / duration, 1);
    const frame = progress < 0.17 ? 0 : progress < 0.4 ? 1 : progress < 0.7 ? 2 : 3;
    const { obstacle, x, y, z, side, obstacleZ, playerHalfDepth } = crash;
    if (platformStumble) {
      const { safeX, safeY, direction, returnLane } = crash;
      const recoil = reducedMotion?.matches ? 1 : easePhase(progress, 0, 0.8);
      const tilt = easePhase(progress, 0, 0.26) * (1 - easePhase(progress, 0.26, 1));
      if (!reducedMotion?.matches) player.showPlatformStumble(frame, -direction, -direction * 0.18 * tilt);
      player.object.position.set(
        x + (safeX - x) * recoil,
        y + (safeY - y) * recoil,
        z
      );
      if (progress === 1) {
        player.recoverFromPlatformStumble(safeY, returnLane);
        crash = null;
        state = 'playing';
        pauseButton.style.display = 'block';
        if (document.hidden || !document.hasFocus()) pause();
      }
      return;
    }
    if (carCrash) {
      if (!reducedMotion?.matches) {
        const recoil = easePhase(progress, 0, 0.52);
        const fall = easePhase(progress, 0.13, 0.85);
        const landing = easePhase(progress, 0.6, 1);
        const rearEdge = obstacleZ + obstacle.hz;
        const impactZ = Math.max(z, rearEdge + playerHalfDepth);
        const fallZ = impactZ + 0.65 * recoil + 0.34 * landing;
        const lift = 0.15 * Math.sin(Math.PI * recoil);
        player.showCrash(frame, -side, 'high', -side * 0.35 * fall);
        player.object.position.set(
          x + side * (0.32 * fall + 0.16 * landing),
          y + (track.heightAt(fallZ) - y) * fall + lift,
          fallZ
        );
      }
      if (reducedMotion?.matches || progress === 1) gameOver();
      return;
    }
    const movement = 1 - (1 - progress) ** 3;
    const tripped = obstacle.type === 'low';
    const hitBeam = obstacle.type === 'high';
    if (tripped && !obstacle.segment) {
      obstacle.mesh.position.z = obstacleZ - 0.19 * movement;
      obstacle.mesh.rotation.x = -0.14 * movement;
    } else if (hitBeam) {
      obstacle.mesh.rotation.x = Math.sin(progress * Math.PI * 3) * (1 - progress) * 0.1;
    }
    if (!obstacle.segment) obstacle.mesh.position.y = track.heightAt(obstacle.mesh.position.z);

    const forwardReach = player.showCrash(frame, -side, obstacle.type);
    const centerZ = obstacle.segment ? obstacleZ : obstacle.mesh.position.z;
    const obstacleFront = centerZ + obstacle.hz + 0.16;
    if (tripped) {
      const catchFoot = easePhase(progress, 0, 0.22);
      const tipOver = easePhase(progress, 0.18, 0.41);
      const crossLog = easePhase(progress, 0.4, 0.72);
      const land = easePhase(progress, 0.72, 0.98);
      const nearSide = obstacleFront + 0.18;
      const farSide = centerZ - obstacle.hz - 0.2;
      const lift = Math.max(y, obstacle.maxY + 0.16);
      const fallZ = z + (nearSide - z) * catchFoot + (farSide - nearSide) * crossLog - 0.28 * land;
      // Covers the widest visible log-crash pose for either avatar, including mirrored poses.
      const fallHalfWidth = 0.94;
      player.object.position.set(
        platforms.keepFallBesideDeck(x + side * movement * 0.22, obstacle.mesh.position.x,
          fallZ - Math.max(forwardReach, playerHalfDepth), fallZ + playerHalfDepth, fallHalfWidth),
        (y + (lift - y) * tipOver) * (1 - land) + 0.48 * crossLog * (1 - crossLog),
        fallZ
      );
    } else if (hitBeam) {
      player.object.position.set(
        x + side * movement * 0.12,
        y * (1 - movement),
        Math.max(z + movement * 1.05, obstacleFront + forwardReach)
      );
    } else {
      const lowerHeight = obstacle.maxY / 2;
      if (!obstacle.segment) {
        const slide = easePhase(progress, 0.05, 0.56);
        const drop = easePhase(progress, 0.56, 0.96);
        const top = obstacle.mesh.userData.topCrate;
        const angle = 0.64 * drop * (1 - drop);
        const halfHeight = lowerHeight / 2;
        const verticalExtent = halfHeight * Math.cos(angle) + obstacle.hz * Math.sin(angle);
        top.rotation.x = -angle;
        top.position.y = verticalExtent + lowerHeight * (1 - drop);
        top.position.z = -(obstacle.hz * 2 + 0.17) * slide;
      }

      const brace = easePhase(progress, 0.32, 0.72);
      const protectedZ = Math.max(z, obstacleFront + forwardReach);
      const supportedZ = obstacle.segment ? protectedZ : centerZ + obstacle.hz + forwardReach * 0.64;
      player.object.position.set(
        x + (obstacle.mesh.position.x - x) * brace * 0.65,
        y * (1 - brace) + lowerHeight * 0.30 * brace,
        protectedZ + (supportedZ - protectedZ) * brace
      );
    }

    player.object.position.y += track.heightAt(player.object.position.z);
    if (progress === 1) gameOver();
  }

  function stop() {
    state = 'ready';
    crash = null;
    kangarooStumble = null;
    obstacles.reset();
    coins.reset();
    platforms.reset();
    eagle.reset();
    player.reset();
    track.reset();
    track.setVisible(false);
    player.setVisible(false);
    obstacles.setVisible(false);
    hud.setVisible(false);
    pauseButton.style.display = 'none';
    pauseScreen.hide();
  }

  function goToHome() {
    stop();
    onHome();
  }

  return {
    start,
    pause,
    resume,
    stop,
    handleHome: goToHome,

    flightTime: () => reducedMotion?.matches ? Infinity : launchTime,

    isPaused: () => state === 'paused',

    isPlaying() {
      return state === 'playing';
    },

    update(dt) {
      if (state === 'crashing') {
        updateCrash(dt);
        return;
      }
      if (state !== 'playing') return;
      if (kangarooStumble) {
        updateKangarooStumble(dt);
        return;
      }
      const passage = track.passage();
      if (passage && passage.s < LEVEL) {
        const travel = advanceRamp(passage.s,dt,RUNNER_CONFIG.speedStart);
        track.advancePassage(travel);
        player.followRamp(passage.x,dt,travel);
        player.object.position.y += track.heightAt(0);
        // Only count distance on the playable course.
        return;
      }
      const previousTime = launchTime;
      launchTime += dt;
      const dz = launchDistance(launchTime) - launchDistance(previousTime);
      distance += dz;
      player.getCollisionBox(previousBox);
      for (const entry of previousReapers.values()) entry.active = false;
      for (const { reaper, segment } of track.getSceneryObstacles()) {
        if (reaper?.isReady() && segment.visible) {
          let entry = previousReapers.get(reaper);
          if (!entry) {
            entry = { position: new THREE.Vector3(), segmentZ: 0, active: true };
            previousReapers.set(reaper, entry);
          } else {
            entry.active = true;
          }
          reaper.position(entry.position);
          entry.segmentZ = segment.position.z;
        }
      }

      if (passage) track.advancePassage(dz);
      track.update(dz, dt);
      platforms.update(dz, obstacles.getActive(), blocksPlatformBetween, track.heightAt, track.offsetAt);
      const platformImpact = player.update(dt, groundHeightAt, deckCenterAt, dz);
      if (platformImpact) {
        beginPlatformStumble(platformImpact);
        return;
      }

      player.getCollisionBox(playerBox);
      const changedRoute = track.changeRoute(dz, previousBox, playerBox);
      const underwater = track.isUnderwater();
      if (changedRoute) {
        obstacles.reset();
        coins.reset();
        platforms.reset();
        platforms.setUnderwater(underwater, track.isRuined());
        eagle.reset();
        spawnTimer = 0;
        onEnvironmentChange(underwater);
        const ramp = track.passage();
        if (ramp) {
          player.followRamp(ramp.x,0,0);
          player.object.position.y += track.heightAt(0);
          hud.showScore(distance,gold);
          return;
        }
      }

      spawnTimer -= dz;
      if (spawnTimer <= 0) {
        const spawnZ = underwater ? RUNNER_CONFIG.tunnelSpawnZ : RUNNER_CONFIG.spawnZ;
        if (!track.blocksSpawnBetween(spawnZ - 6, spawnZ + dz + 6)) {
          obstacles.spawnRow(x => !platforms.blocksObstacleAt(spawnZ, x), underwater, track.ruinedSectorAt(spawnZ));
        }
        spawnTimer = RUNNER_CONFIG.spawnDistanceMin + Math.random() * (RUNNER_CONFIG.spawnDistanceMax - RUNNER_CONFIG.spawnDistanceMin);
      }

      obstacles.update(dz, track.heightAt);
      track.updateWolf(dt, obstacles.getActive(), platforms);

      if (track.missedWaterJump(dz, previousBox, playerBox)) {
        crash = { water: true, elapsed: 0, ...player.object.position };
        onImpact?.({ type: 'water' });
        showCrash();
        return;
      }
      if (!underwater) {
        if (track.hitPenguins(playerBox, previousBox, dz)) {
          onImpact?.({ type: 'animal' });
        }
        track.splashThroughPuddle(playerBox, previousBox, dz);
      }
      const activeObstacles = obstacles.getActive();
      const scenery = track.getSceneryObstacles();
      for (let i = 0; i < activeObstacles.length + scenery.length; i++) {
        const obstacle = i < activeObstacles.length ? activeObstacles[i] : scenery[i - activeObstacles.length];
        const { reaper, segment } = obstacle;
        if (reaper) {
          const previous = previousReapers.get(reaper);
          if (!previous || !previous.active || !segment.visible) continue;
          const current = reaper.position(reaperCurrentPos);
          // A recycled segment jumps to the far end of the track.
          const start = segment.position.z >= previous.segmentZ ? previous.position : current;
          if (checkMovingObstacleCollision(previousBox, playerBox, start, current, obstacle)) {
            const side = Math.sign(current.x - playerBox.x) || 1;
            crash = { reaper, head: player.reaperHeadPosition(), elapsed: 0, side };
            onImpact?.({ type: 'reaper' });
            showCrash();
            return;
          }
          continue;
        }
        const currentZ = obstacle.mesh.position.z + (obstacle.segment?.position.z ?? 0);
        const previousZ = obstacle.segment ? currentZ - dz : (obstacle.previousZ ?? currentZ);
        const nearestZ = Math.max(previousZ, Math.min(0, currentZ));
        if (Math.abs(nearestZ) >= obstacle.hz + playerBox.halfZ) continue;
        obstacleBox.x = obstacle.mesh.position.x;
        obstacleBox.z = nearestZ;
        obstacleBox.minY = obstacle.minY;
        obstacleBox.maxY = obstacle.maxY;
        obstacleBox.hx = obstacle.hx;
        obstacleBox.hz = obstacle.hz;
        if (checkPlayerObstacleCollision(playerBox, obstacleBox)) {
          beginCrash(obstacle, playerBox.halfZ, currentZ);
          return;
        }
      }
      if (!underwater) {
        const kangarooImpact = track.hitKangaroo(playerBox, previousBox, dz);
        if (kangarooImpact) {
          onImpact?.({ type: 'animal' });
          kangarooStumble = { ...kangarooImpact, elapsed: 0 };
          updateKangarooStumble(0);
        }
      }
      const collectedCoins = coins.update(dt, dz, playerBox, activeObstacles, platforms.getGroundHeight,
        track.blocksSpawnBetween, track.heightAt, track.offsetAt);
      gold += collectedCoins;
      for (let index = 0; index < collectedCoins; index++) onCoinCollected?.();
      if (!underwater && !track.isRuined()) eagle.update(dt);
      hud.showScore(distance, gold);
    }
  };
}

