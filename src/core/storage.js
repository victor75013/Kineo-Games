/* --------------------------------------------------
   Fichier : src/core/storage.js
   Rôle    : Persistance du meilleur score dans le localStorage
   Qui le modifie : Développeur Outils / Moteur de jeu
-------------------------------------------------- */

const BEST_SCORE_KEY = 'runnerBest';

export function loadBestScore() {
  try {
    return Number(localStorage.getItem(BEST_SCORE_KEY)) || 0;
  } catch (error) {
    return 0;
  }
}

export function saveBestScore(score) {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(score));
  } catch (error) {
    // The game remains playable when browser storage is unavailable.
  }
}
