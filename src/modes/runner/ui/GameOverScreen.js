/* --------------------------------------------------
   Fichier : src/modes/runner/ui/GameOverScreen.js
   Rôle    : Écran de défaite et affichage du record
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { RUNNER_TEXTS } from '../texts/texts.js';

export function createGameOverScreen(onCustomize) {
  const overlay = document.getElementById('overlay');

  return {
    show({ onRestart, onHome }) {
      overlay.innerHTML = `<div class="overlay-actions" role="group" tabindex="-1" aria-label="${RUNNER_TEXTS.gameOver.title}">
          <button id="replay-btn" class="home-action" type="button">
            <span class="home-action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 11a8 8 0 1 1 2.3 6.7M4 5v6h6"/></svg></span>
            <span class="home-action-label">${RUNNER_TEXTS.gameOver.replay}</span>
          </button>
          <button id="game-over-appearance" class="home-action" type="button">
            <span class="home-action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/></svg></span>
            <span class="home-action-label">Apparence</span>
          </button>
          <button id="game-over-weather" class="home-action" type="button">
            <span class="home-action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 18a4 4 0 1 1 .8-7.9 5 5 0 0 1 9.5 1.8A3.1 3.1 0 1 1 18 18Z"/></svg></span>
            <span class="home-action-label">Météo</span>
          </button>
          <button id="home-btn" class="home-action" type="button">
            <span class="home-action-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9"/></svg></span>
            <span class="home-action-label">${RUNNER_TEXTS.gameOver.home}</span>
          </button>
        </div>`;
      overlay.classList.add('runner-end-overlay');
      overlay.style.display = 'flex';
      const replay = document.getElementById('replay-btn');
      replay.onclick = onRestart;
      document.getElementById('game-over-appearance').onclick = () => onCustomize('appearance', onRestart);
      document.getElementById('game-over-weather').onclick = () => onCustomize('weather', onRestart);
      document.getElementById('home-btn').onclick = onHome;
      overlay.firstElementChild.focus({ preventScroll: true });
    },
    hide() {
      overlay.style.display = 'none';
      overlay.classList.remove('runner-end-overlay');
    }
  };
}

