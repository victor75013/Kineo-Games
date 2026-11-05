/* --------------------------------------------------
   Fichier : src/modes/coaching/logic/CoachingLogic.js
   Rôle    : Machine d'état et mise à jour du Coaching (contract, hold, release, countdown)
   Qui le modifie : Développeur Gameplay / Logique Coaching
-------------------------------------------------- */

import { COACHING_CONFIG } from '../config/config.js';
import { COACHING_TEXTS } from '../texts/texts.js';
import { createCoachMesh } from '../entities/CoachMesh.js';

export function createCoachingLogic({ scene, coachingScreen, completeScreen, onHome }) {
  const character = createCoachMesh();
  scene.add(character);

  let state = 'inactive';
  let repetition = 1;
  let holdTime = 0;
  let tension = 0;
  let countdownTime = 0;

  function updateHud(phase, progress) {
    coachingScreen.update({
      repetition,
      totalRepetitions: COACHING_CONFIG.totalRepetitions,
      phase,
      progress
    });
  }

  function start() {
    state = 'contract';
    repetition = 1;
    holdTime = 0;
    tension = 0;
    countdownTime = 0;
    character.visible = true;
    coachingScreen.show({
      repetition,
      totalRepetitions: COACHING_CONFIG.totalRepetitions,
      phase: COACHING_TEXTS.contract,
      progress: 0,
      onHome: goToHome
    });
  }

  function stop() {
    state = 'inactive';
    repetition = 1;
    holdTime = 0;
    tension = 0;
    countdownTime = 0;
    character.position.set(...COACHING_CONFIG.character.initialPosition);
    character.visible = false;
    coachingScreen.hide();
    completeScreen.hide();
  }

  function goToHome() {
    stop();
    onHome();
  }

  return {
    start,
    stop,
    home: goToHome,
    character,

    isActive() {
      return state === 'contract'
        || state === 'holding'
        || state === 'release'
        || state === 'countdown';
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
        updateHud(COACHING_TEXTS.hold, 0);
      }
    },

    release() {
      if (state === 'holding') {
        holdTime = 0;
        tension = 0;
        character.position.set(...COACHING_CONFIG.character.initialPosition);
        state = 'contract';
        updateHud(COACHING_TEXTS.contract, 0);
        return;
      }
      if (state !== 'release') return;
      if (repetition >= COACHING_CONFIG.totalRepetitions) {
        state = 'complete';
        character.visible = false;
        coachingScreen.hide();
        completeScreen.show({
          totalRepetitions: COACHING_CONFIG.totalRepetitions,
          onHome: goToHome
        });
        return;
      }
      repetition += 1;
      holdTime = 0;
      tension = 0;
      countdownTime = COACHING_CONFIG.repetitionBreak;
      state = 'countdown';
      updateHud(String(COACHING_CONFIG.repetitionBreak), 0);
    },

    update(dt) {
      if (state === 'countdown') {
        countdownTime -= dt;
        if (countdownTime <= 0) {
          state = 'contract';
          updateHud(COACHING_TEXTS.contract, 0);
        } else {
          updateHud(String(Math.ceil(countdownTime)), 0);
        }
        return;
      }
      if (state !== 'holding') return;
      holdTime += dt;
      tension = Math.min(1, holdTime / COACHING_CONFIG.holdDuration);
      const progress = tension;
      character.position.x = Math.sin(holdTime * COACHING_CONFIG.shakeFrequencyX) * COACHING_CONFIG.shakeAmplitudeX * tension;
      character.position.y = Math.cos(holdTime * COACHING_CONFIG.shakeFrequencyY) * COACHING_CONFIG.shakeAmplitudeY * tension;
      if (tension >= 1) {
        state = 'release';
        updateHud(COACHING_TEXTS.release, 1);
      } else {
        updateHud(COACHING_TEXTS.hold, progress);
      }
    },

    resetVisual() {
      stop();
    }
  };
}

