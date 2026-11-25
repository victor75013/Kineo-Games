/* --------------------------------------------------
   Fichier : src/modes/runner/texts/texts.js
   Rôle    : Textes spécifiques au mode Endless Runner (HUD, Game Over, Pause)
   Qui le modifie : Équipe Rédaction / Textes Runner
-------------------------------------------------- */

export const RUNNER_TEXTS = {
  score: meters => `${Math.floor(meters)} m`,
  gold: count => `${count} ${count > 1 ? 'pièces d’or' : 'pièce d’or'}`,

  pause: {
    title: 'PAUSE',
    resume: 'Revenir à la partie',
    replay: 'Rejouer',
    home: 'Accueil'
  },

  gameOver: {
    title: 'GAME OVER',
    score: score => `Score : <b>${score} m</b>`,
    record: best => `Record : ${best} m`,
    replay: 'Rejouer',
    home: 'Accueil'
  }
};

