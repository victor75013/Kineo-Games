/* --------------------------------------------------
   Fichier : src/ui/screens/FullscreenButton.js
   Rôle    : Gestion du bouton plein écran global
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { COMMON_TEXTS } from '../../../content/common/texts.js';

export function setupFullscreenButton() {
  const btn = document.getElementById('fullscreen-btn');
  const buttons = [btn];
  // Les fenêtres modales passent au-dessus du bouton principal : chacune
  // reçoit sa copie, affichée au même endroit, en bas à droite.
  for (const dialog of document.querySelectorAll('dialog')) {
    const control = btn.cloneNode(true);
    control.removeAttribute('id');
    control.classList.add('fullscreen-dialog-button');
    dialog.append(control);
    buttons.push(control);
  }

  function setLabel(label) {
    for (const button of buttons) {
      button.setAttribute('aria-label', label);
      button.title = label;
    }
  }

  function updateLabel() {
    const fullscreen = Boolean(document.fullscreenElement);
    for (const button of buttons) button.toggleAttribute('data-fullscreen', fullscreen);
    setLabel(fullscreen
      ? COMMON_TEXTS.hud.fullscreenExit
      : COMMON_TEXTS.hud.fullscreenEnter);
  }
  updateLabel();

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      setLabel(COMMON_TEXTS.hud.fullscreenUnavailable);
    }
  }
  buttons.forEach(button => button.addEventListener('click', toggleFullscreen));

  document.addEventListener('fullscreenchange', updateLabel);
}

