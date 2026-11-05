import * as THREE from '../core/three.js';
import { THEME } from '../theme.js';
import { TEXTS } from '../../content/texts.js';

const TOTAL_REPETITIONS = 10;
const HOLD_DURATION = 5;
const REPETITION_BREAK = 3;

export function createCoachingMode(scene, hud, onHome) {
  const character = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 2.2, 0.9),
    new THREE.MeshLambertMaterial({ color: THEME.coaching.body })
  );
  body.position.y = 1.1;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.52, 24, 24),
    new THREE.MeshLambertMaterial({ color: THEME.coaching.head })
  );
  head.position.y = 2.65;
  character.add(body, head);
  character.position.set(0, 0, -1.5);
  character.visible = false;
  scene.add(character);

  let state = 'inactive';
  let repetition = 1;
  let holdTime = 0;
  let tension = 0;
  let countdownTime = 0;

  function updateHud(phase, progress) {
    hud.updateCoaching(repetition, TOTAL_REPETITIONS, phase, progress);
  }

  function start() {
    state = 'contract';
    repetition = 1;
    holdTime = 0;
    tension = 0;
    countdownTime = 0;
    character.visible = true;
    hud.showCoaching(repetition, TOTAL_REPETITIONS, TEXTS.coaching.contract, 0, home);
  }

  function home() {
    state = 'inactive';
    character.visible = false;
    onHome();
  }

  return {
    start,
    home,
    isActive() {
      return state !== 'inactive';
    },
    isPlaying() {
      return state === 'contract'
        || state === 'holding'
        || state === 'release'
        || state === 'countdown';
    },
    press() {
      if (state === 'contract') {
        state = 'holding';
        holdTime = 0;
        updateHud(TEXTS.coaching.hold, 0);
      }
    },
    release() {
      if (state === 'holding') {
        holdTime = 0;
        tension = 0;
        character.position.set(0, 0, -1.5);
        state = 'contract';
        updateHud(TEXTS.coaching.contract, 0);
        return;
      }
      if (state !== 'release') return;
      if (repetition >= TOTAL_REPETITIONS) {
        state = 'complete';
        character.visible = false;
        hud.showCoachingComplete(home, TOTAL_REPETITIONS);
        return;
      }
      repetition += 1;
      holdTime = 0;
      tension = 0;
      countdownTime = REPETITION_BREAK;
      state = 'countdown';
      updateHud(String(REPETITION_BREAK), 0);
    },
    update(dt) {
      if (state === 'countdown') {
        countdownTime -= dt;
        if (countdownTime <= 0) {
          state = 'contract';
          updateHud(TEXTS.coaching.contract, 0);
        } else {
          updateHud(String(Math.ceil(countdownTime)), 0);
        }
        return;
      }
      if (state !== 'holding') return;
      holdTime += dt;
      tension = Math.min(1, holdTime / HOLD_DURATION);
      const progress = tension;
      character.position.x = Math.sin(holdTime * 42) * 0.035 * tension;
      character.position.y = Math.cos(holdTime * 37) * 0.025 * tension;
      if (tension >= 1) {
        state = 'release';
        updateHud(TEXTS.coaching.release, 1);
      } else {
        updateHud(TEXTS.coaching.hold, progress);
      }
    },
    resetVisual() {
      character.position.set(0, 0, -1.5);
      character.visible = false;
    }
  };
}
