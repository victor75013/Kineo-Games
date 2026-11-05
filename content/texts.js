// ============================================================
//  TEXTES DU JEU — titres, boutons, messages.
//  Modifier ici uniquement : aucun autre fichier à toucher.
//  Les valeurs sous forme de fonction reçoivent des données du jeu.
// ============================================================

export const TEXTS = {
  pageTitle: 'Endless Runner 3D',

  hud: {
    score: meters => `${Math.floor(meters)} m`,
    fullscreenEnter: 'Plein écran',
    fullscreenExit: 'Quitter le plein écran',
    fullscreenUnavailable: 'Plein écran indisponible',
    pauseButton: 'Pause'
  },

  home: {
    title: 'CHOISIS TON MODE',
    runnerButton: 'Endless Runner',
    coachingButton: 'Coaching contraction'
  },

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
  },

  coaching: {
    repetition: (current, total) => `Répétition ${current} / ${total}`,
    contract: 'Contracte !',
    hold: 'Maintiens !',
    release: 'Relâche !',
    homeButton: 'Accueil',
    complete: {
      title: 'SÉANCE TERMINÉE',
      message: total => `Bravo, tu as terminé les ${total} répétitions.`,
      homeButton: 'Accueil'
    }
  }
};
