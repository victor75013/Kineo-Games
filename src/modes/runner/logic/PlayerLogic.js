/* --------------------------------------------------
   Fichier : src/modes/runner/logic/PlayerLogic.js
   Rôle    : Logique de déplacement du joueur (voies, saut, glissade, hitboxes)
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

import { RUNNER_CONFIG } from '../config/config.js';
import { BEAT_SECONDS, FIRST_BEAT, jumpBeat, slideBeat } from './RunnerMotion.js';
import { departurePose, greetingPose } from './RunnerGreeting.js';
import { createPlayerMesh } from '../entities/PlayerMesh.js';

export function createPlayerLogic(scene) {
  const { root: player, rig, setFrame, prepareActions, refreshOutfit, updateContactShadow,
    reaperHeadPosition, showReaperDefeat } = createPlayerMesh();
  const laneWidth = RUNNER_CONFIG.lanes[1] - RUNNER_CONFIG.lanes[0];
  player.visible = false;
  scene.add(player);

  let lane = 1;
  let vy = 0;
  let jumpY = 0;
  let grounded = true;
  let jumping = false;
  let slideT = 0;
  let queuedSlide = false;
  let strideTime = 0;

  return {
    object: player,
    prepareActions,
    refreshOutfit,
    updateContactShadow,
    reaperHeadPosition,
    showReaperDefeat,

    setVisible(visible) {
      player.visible = visible;
    },

    showCrash(frame, direction, obstacleType, lean = 0) {
      return setFrame(frame, 'crash', direction, obstacleType, lean);
    },

    showPlatformStumble(frame, direction, lean) {
      setFrame(frame, 'sidestep', direction, undefined, lean);
    },

    showKangarooStumble(elapsed, direction) {
      const progress = Math.min(elapsed / 0.48, 1);
      const lean = direction * 0.32 * Math.sin(Math.PI * 3 * progress) * (1 - progress);
      setFrame(Math.min(3, Math.floor(progress * 4)), 'sidestep', direction, undefined, lean);
    },

    showWaterFall(frame, lean) {
      setFrame(frame, 'waterFall', 1, undefined, lean);
    },

    recoverFromPlatformStumble(groundY, returnLane) {
      lane = returnLane;
      jumpY = groundY;
      vy = 0;
      grounded = true;
      jumping = false;
      slideT = 0;
      queuedSlide = false;
      rig.scale.y = 1;
      setFrame(0);
    },

    greet(seconds, elapsed) {
      const { frame, side } = elapsed === undefined ? greetingPose(seconds) : departurePose(seconds, elapsed);
      setFrame(frame, 'greeting', side);
    },

    showAppearance(frame, preview = false) {
      setFrame(frame, preview ? 'preview' : 'appearance');
    },

    reset() {
      lane = 1;
      vy = 0;
      jumpY = 0;
      grounded = true;
      jumping = false;
      slideT = 0;
      queuedSlide = false;
      strideTime = FIRST_BEAT * BEAT_SECONDS;
      player.position.set(0, 0, 0);
      rig.scale.y = 1;
      refreshOutfit();
      setFrame(FIRST_BEAT);
    },

    followRamp(x,dt,travel) {
      lane = RUNNER_CONFIG.lanes.indexOf(x);
      jumpY = vy = slideT = 0;
      queuedSlide = jumping = false;
      grounded = true;
      rig.scale.y = 1;
      player.position.x += (x-player.position.x)*(1-Math.exp(-dt*13));
      strideTime += .78*dt + .22*travel/RUNNER_CONFIG.speedStart;
      const beat = strideTime/BEAT_SECONDS;
      player.position.y = Math.sin(Math.PI*beat/4)**2*.035;
      setFrame(Math.floor(beat)%8);
    },

    moveLeft() {
      lane = Math.max(0, lane - 1);
    },

    moveRight() {
      lane = Math.min(RUNNER_CONFIG.lanes.length - 1, lane + 1);
    },

    jump() {
      if (!grounded) return false;
      grounded = false;
      jumping = true;
      vy = RUNNER_CONFIG.jumpVelocity;
      slideT = 0;
      return true;
    },

    slide() {
      if (slideT > 0) return;
      if (grounded) {
        slideT = RUNNER_CONFIG.slideTime;
      } else {
        vy = RUNNER_CONFIG.slideDownwardVelocity;
        queuedSlide = true;
      }
    },

    update(dt, groundHeightAt, deckCenterAt, travel) {
      // Short first steps lengthen with speed without slowing jumps or lane input.
      strideTime += .78 * dt + .22 * travel / RUNNER_CONFIG.speedStart;
      const currentX = player.position.x;
      const lateralOffset = RUNNER_CONFIG.lanes[lane] - currentX;
      const nextX = currentX + lateralOffset * Math.min(1, dt * RUNNER_CONFIG.laneLerpSpeed);
      const currentGround = groundHeightAt(currentX);
      const targetGround = groundHeightAt(nextX);
      const midpointX = (currentX + nextX) / 2;
      const currentDeck = deckCenterAt(currentX);
      const nextDeck = deckCenterAt(midpointX) ?? deckCenterAt(nextX);
      if (nextDeck !== undefined && nextDeck !== currentDeck) {
        const crossingHeight = Math.max(targetGround, groundHeightAt(midpointX));
        const nextJumpY = jumpY + (vy - RUNNER_CONFIG.gravity * dt) * dt;
        if (!jumping || Math.min(jumpY, nextJumpY) + 0.045 < crossingHeight) {
          const direction = Math.sign(lateralOffset);
          const returnLane = RUNNER_CONFIG.lanes.indexOf(nextDeck) - direction;
          return { direction, returnLane };
        }
      }
      player.position.x = nextX;
      const groundY = targetGround;
      if (grounded && currentGround > groundY + 0.045) grounded = false;

      if (grounded) {
        jumpY = groundY;
      } else {
        vy -= RUNNER_CONFIG.gravity * dt;
        jumpY += vy * dt;
        if (jumpY <= groundY) {
          // Touch down on one leg and advance the stride clock immediately.
          // Preserve subframe travel past contact so timing is stable across FPS.
          if (!queuedSlide && vy < -3) {
            strideTime = (FIRST_BEAT - 1) * BEAT_SECONDS + Math.min(dt, (jumpY - groundY) / vy);
          }
          jumpY = groundY;
          vy = 0;
          grounded = true;
          jumping = false;
          if (queuedSlide) {
            slideT = RUNNER_CONFIG.slideTime;
            queuedSlide = false;
          }
        }
      }

      player.position.y = jumpY;
      if (slideT > 0) slideT -= dt;
      const targetScale = slideT > 0 ? RUNNER_CONFIG.slideScaleTarget : 1;
      rig.scale.y += (targetScale - rig.scale.y) * Math.min(1, dt * RUNNER_CONFIG.slideScaleSpeed);
      if (grounded && slideT <= 0) {
        const remaining = Math.abs(lateralOffset) / laneWidth;
        if (remaining > 0.035) {
          const sidestepFrame = remaining > 0.72 ? 0 : remaining > 0.32 ? 1 : remaining > 0.12 ? 2 : 3;
          setFrame(sidestepFrame, 'sidestep', Math.sign(lateralOffset));
        } else {
          const beat = strideTime / BEAT_SECONDS;
          const phase = (beat % 4) / 4;
          player.position.y = jumpY + Math.sin(Math.PI * phase) ** 2 * .035;
          setFrame(Math.floor(beat) % 8);
        }
      } else if (slideT > 0) {
        const progress = 1 - slideT / RUNNER_CONFIG.slideTime;
        setFrame(slideBeat(progress), 'slide');
      } else {
        setFrame(jumpBeat(vy), 'jump');
      }
    },

    getCollisionBox(out = {}) {
      out.x = player.position.x;
      out.grounded = grounded;
      out.minY = jumpY;
      out.maxY = jumpY + RUNNER_CONFIG.player.height * rig.scale.y;
      out.halfW = RUNNER_CONFIG.player.halfWidth;
      out.halfZ = RUNNER_CONFIG.player.halfDepth;
      return out;
    }
  };
}

