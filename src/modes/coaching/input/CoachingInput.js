/* --------------------------------------------------
   Fichier : src/modes/coaching/input/CoachingInput.js
   Rôle    : Écoute des appuis et relâchements de touche pour le Coaching
   Qui le modifie : Développeur Gameplay / Logique Coaching
-------------------------------------------------- */

export function registerCoachingInput(coachingLogic) {
  let pressed = false;

  function handleDown() {
    if (pressed) return;
    pressed = true;
    coachingLogic.press();
  }

  function handleUp() {
    if (!pressed) return;
    pressed = false;
    coachingLogic.release();
  }

  window.addEventListener('keydown', e => {
    if (e.code === 'Space' && coachingLogic.isActive()) {
      e.preventDefault();
      handleDown();
    }
  });

  window.addEventListener('keyup', e => {
    if (e.code === 'Space' && coachingLogic.isActive()) {
      e.preventDefault();
      handleUp();
    }
  });

  window.addEventListener('pointerdown', e => {
    if (e.target.tagName === 'BUTTON') return;
    if (coachingLogic.isActive()) handleDown();
  });

  window.addEventListener('pointerup', () => {
    if (coachingLogic.isActive()) handleUp();
  });
}

