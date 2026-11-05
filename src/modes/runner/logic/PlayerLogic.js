/* --------------------------------------------------
   Fichier : src/modes/runner/logic/PlayerLogic.js
   Rôle    : Logique de déplacement du joueur (voies, saut, glissade, hitboxes)
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

import { RUNNER_CONFIG } from '../config/config.js';
import { createPlayerMesh } from '../entities/PlayerMesh.js';

export function createPlayerLogic(scene) {
  const { root: player, rig } = createPlayerMesh();
  player.visible = false;
  scene.add(player);

  let lane = 1;
  let vy = 0;
  let jumpY = 0;
  let slideT = 0;
  let queuedSlide = false;
  let time = 0;

  return {
    object: player,
    dimensions: {
      height: RUNNER_CONFIG.player.height,
      halfW: RUNNER_CONFIG.player.halfWidth,
      halfZ: RUNNER_CONFIG.player.halfDepth
    },

    setVisible(visible) {
      player.visible = visible;
    },

    reset() {
      lane = 1;
      vy = 0;
      jumpY = 0;
      slideT = 0;
      queuedSlide = false;
      time = 0;
      player.position.set(0, 0, 0);
      rig.scale.y = 1;
    },

    moveLeft() {
      lane = Math.max(0, lane - 1);
    },

    moveRight() {
      lane = Math.min(RUNNER_CONFIG.lanes.length - 1, lane + 1);
    },

    jump() {
      if (jumpY === 0) {
        vy = RUNNER_CONFIG.jumpVelocity;
        slideT = 0;
      }
    },

    slide() {
      if (jumpY === 0) {
        slideT = RUNNER_CONFIG.slideTime;
      } else {
        vy = RUNNER_CONFIG.slideDownwardVelocity;
        queuedSlide = true;
      }
    },

    update(dt) {
      time += dt;
      player.position.x += (RUNNER_CONFIG.lanes[lane] - player.position.x) * Math.min(1, dt * RUNNER_CONFIG.laneLerpSpeed);

      if (jumpY > 0 || vy > 0) {
        vy -= RUNNER_CONFIG.gravity * dt;
        jumpY += vy * dt;
        if (jumpY <= 0) {
          jumpY = 0;
          vy = 0;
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
      if (jumpY === 0 && slideT <= 0) {
        player.position.y = Math.abs(Math.sin(time * RUNNER_CONFIG.bobbingFrequency)) * RUNNER_CONFIG.bobbingAmplitude;
      }
    },

    getCollisionBox() {
      return {
        x: player.position.x,
        minY: jumpY,
        maxY: jumpY + RUNNER_CONFIG.player.height * rig.scale.y,
        halfW: RUNNER_CONFIG.player.halfWidth,
        halfZ: RUNNER_CONFIG.player.halfDepth
      };
    }
  };
}

