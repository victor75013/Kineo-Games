/* --------------------------------------------------
   Fichier : src/modes/coaching/input/CoachingInput.js
   Rôle    : Écoute des appuis et relâchements de touche pour le Coaching
   Qui le modifie : Développeur Gameplay / Logique Coaching
-------------------------------------------------- */

export function registerCoachingInput(coachingLogic, canInteract, onRelease) {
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
    onRelease();
  }

  window.addEventListener('keydown', e => {
    if (e.code === 'Space' && canInteract()) {
      e.preventDefault();
      handleDown();
    }
  });

  window.addEventListener('keyup', e => {
    if (e.code === 'Space' && canInteract()) {
      e.preventDefault();
      handleUp();
    }
  });

  window.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    if (canInteract()) handleDown();
  });

  window.addEventListener('pointerup', () => {
    if (canInteract()) handleUp();
  });

  window.addEventListener('pointercancel', () => {
    if (canInteract()) handleUp();
  });

  return handleUp;
}

