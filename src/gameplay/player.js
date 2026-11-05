import * as THREE from '../core/three.js';
import { GRAVITY, JUMP_V, LANES, PLAYER_H, PLAYER_HALF_W, PLAYER_HALF_Z, SLIDE_TIME } from '../core/config.js';
import { THEME } from '../theme.js';

export function createPlayer(scene) {
  const player = new THREE.Group();
  const rig = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 1.2, 0.8),
    new THREE.MeshLambertMaterial({ color: THEME.player.body })
  );
  body.position.y = 0.6;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 16, 16),
    new THREE.MeshLambertMaterial({ color: THEME.player.head })
  );
  head.position.y = 1.4;
  rig.add(body, head);
  player.add(rig);
  scene.add(player);

  let lane = 1;
  let vy = 0;
  let jumpY = 0;
  let slideT = 0;
  let queuedSlide = false;
  let time = 0;

  return {
    object: player,
    dimensions: { height: PLAYER_H, halfW: PLAYER_HALF_W, halfZ: PLAYER_HALF_Z },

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
      lane = Math.min(2, lane + 1);
    },

    jump() {
      if (jumpY === 0) {
        vy = JUMP_V;
        slideT = 0;
      }
    },

    slide() {
      if (jumpY === 0) {
        slideT = SLIDE_TIME;
      } else {
        vy = -18;
        queuedSlide = true;
      }
    },

    update(dt) {
      time += dt;
      player.position.x += (LANES[lane] - player.position.x) * Math.min(1, dt * 14);

      if (jumpY > 0 || vy > 0) {
        vy -= GRAVITY * dt;
        jumpY += vy * dt;
        if (jumpY <= 0) {
          jumpY = 0;
          vy = 0;
          if (queuedSlide) {
            slideT = SLIDE_TIME;
            queuedSlide = false;
          }
        }
      }

      player.position.y = jumpY;
      if (slideT > 0) slideT -= dt;
      const targetScale = slideT > 0 ? 0.4 : 1;
      rig.scale.y += (targetScale - rig.scale.y) * Math.min(1, dt * 25);
      if (jumpY === 0 && slideT <= 0) {
        player.position.y = Math.abs(Math.sin(time * 14)) * 0.08;
      }
    },

    getCollisionBox() {
      return {
        x: player.position.x,
        minY: jumpY,
        maxY: jumpY + PLAYER_H * rig.scale.y,
        halfW: PLAYER_HALF_W,
        halfZ: PLAYER_HALF_Z
      };
    }
  };
}
