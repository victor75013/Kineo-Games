/* --------------------------------------------------
   Fichier : src/modes/coaching/logic/CoachingLogic.js
   Rôle    : Machine d'état et mise à jour du Coaching (contract, hold, release, countdown)
   Qui le modifie : Développeur Gameplay / Logique Coaching
-------------------------------------------------- */

import { COACHING_CONFIG } from '../config/config.js';
import { COACHING_TEXTS, COACHING_PHASE } from '../texts/texts.js';
import { createCoachMesh } from '../entities/CoachMesh.js';

export function createCoachingLogic({ scene, coachingScreen, completeScreen, onHome }) {
  const { root: character, refreshOutfit } = createCoachMesh();
  scene.add(character);

  let state = 'inactive';
  let repetition = 1;
  let holdTime = 0;
  let tension = 0;

  function updateHud(phase, progress) {
    coachingScreen.update({
      repetition,
      totalRepetitions: COACHING_CONFIG.totalRepetitions,
      phase,
      progress
    });
  }

  function start(muscle, exercise) {
    state = 'contract';
    repetition = 1;
    holdTime = 0;
    tension = 0;
    refreshOutfit();
    // A guided exercise is shown by its 3D demonstration instead of the flat sprite.
    character.visible = !exercise;
    coachingScreen.show({
      muscle,
      exercise,
      repetition,
      totalRepetitions: COACHING_CONFIG.totalRepetitions,
      phase: COACHING_PHASE.CONTRACT,
      progress: 0,
      onHome: goToHome
    });
  }

  function stop() {
    state = 'inactive';
    repetition = 1;
    holdTime = 0;
    tension = 0;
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
        updateHud(COACHING_PHASE.HOLD, 0);
      }
    },

    release() {
      if (state === 'holding') {
        holdTime = 0;
        tension = 0;
        character.position.set(...COACHING_CONFIG.character.initialPosition);
        state = 'contract';
        updateHud(COACHING_PHASE.CONTRACT, 0);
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
      state = 'contract';
      updateHud(COACHING_PHASE.CONTRACT, 0);
    },

    update(dt) {
      if (state !== 'holding') return;
      holdTime += dt;
      tension = Math.min(1, holdTime / COACHING_CONFIG.holdDuration);
      const progress = tension;

      // Tremblement 3D adouci et synchronisé sur le seuil des 70%
      if (tension >= 0.7) {
        const shakeTension = (tension - 0.7) / 0.3; // monte de 0 à 1 entre 70% et 100%
        character.position.x = Math.sin(holdTime * COACHING_CONFIG.shakeFrequencyX) * (COACHING_CONFIG.shakeAmplitudeX * 0.6) * shakeTension;
        character.position.y = Math.cos(holdTime * COACHING_CONFIG.shakeFrequencyY) * (COACHING_CONFIG.shakeAmplitudeY * 0.6) * shakeTension;
      } else {
        character.position.set(...COACHING_CONFIG.character.initialPosition);
      }

      if (tension >= 1) {
        state = 'release';
        updateHud(COACHING_PHASE.RELEASE, 1);
      } else {
        updateHud(COACHING_PHASE.HOLD, progress);
      }
    },

    resetVisual() {
      stop();
    }
  };
}

