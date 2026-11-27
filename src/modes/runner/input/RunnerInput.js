/* --------------------------------------------------
   Fichier : src/modes/runner/input/RunnerInput.js
   Rôle    : Écoute des touches du clavier pour le mode Endless Runner
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

export function registerRunnerInput({
  isActive = () => true,
  isPlaying,
  canQuickStart = () => false,
  onStart,
  onLeft,
  onRight,
  onJump,
  onSlide
}) {
  window.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.repeat || e.target.closest?.('#runner-wardrobe')) return;

    // Ne rien faire si le mode Runner n'est pas le mode actif
    if (!isActive()) return;

    if (!isPlaying()) {
      // Autoriser le démarrage rapide uniquement si permis (ex: après un Game Over)
      if (canQuickStart() && !(e.target instanceof HTMLButtonElement)) {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          e.preventDefault();
          onStart();
        }
      }
      return;
    }

    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      onLeft();
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      onRight();
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
      e.preventDefault();
      onJump();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      onSlide();
    }
  });
}

