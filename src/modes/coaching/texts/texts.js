/* --------------------------------------------------
   Fichier : src/modes/coaching/texts/texts.js
   Rôle    : Textes spécifiques au mode Coaching (consignes, répétitions, fin)
   Qui le modifie : Équipe Rédaction / Textes Coaching
-------------------------------------------------- */

export const COACHING_TEXTS = {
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
};

