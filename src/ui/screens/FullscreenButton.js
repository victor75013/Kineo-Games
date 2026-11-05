/* --------------------------------------------------
   Fichier : src/ui/screens/FullscreenButton.js
   Rôle    : Gestion du bouton plein écran global
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { COMMON_TEXTS } from '../../../content/common/texts.js';

export function setupFullscreenButton() {
  const btn = document.getElementById('fullscreen-btn');

  function updateLabel() {
    btn.textContent = document.fullscreenElement
      ? COMMON_TEXTS.hud.fullscreenExit
      : COMMON_TEXTS.hud.fullscreenEnter;
  }
  updateLabel();

  btn.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      btn.textContent = COMMON_TEXTS.hud.fullscreenUnavailable;
    }
  });

  document.addEventListener('fullscreenchange', updateLabel);
}

