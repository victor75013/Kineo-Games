/* --------------------------------------------------
   Fichier : src/modes/runner/texts/texts.js
   Rôle    : Textes spécifiques au mode Endless Runner (HUD, Game Over, Pause)
   Qui le modifie : Équipe Rédaction / Textes Runner
-------------------------------------------------- */

export const RUNNER_TEXTS = {
  score: (points, meters) => `${points} pts · ${Math.floor(meters)} m`,
  gold: count => `${count} ${count > 1 ? 'pièces d’or' : 'pièce d’or'}`,
  tunnelEntrance: 'TUNNEL',
  sensorConnected: 'Capteur connecté',
  sensorDisconnected: 'Capteur non connecté',
  sensorConnectionLost: 'Connexion au capteur perdue. Vous pouvez continuer au clavier.',
  tunnelExit: 'SURFACE',
  ruinedLandscape: 'Vallée en ruines',

  pause: {
    title: 'Pause',
    resume: 'Revenir à la partie',
    replay: 'Rejouer',
    home: 'Accueil'
  },

  gameOver: {
    title: 'Fin de la course',
    replay: 'Rejouer',
    home: 'Accueil'
  }
};

