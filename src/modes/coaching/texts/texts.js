/* --------------------------------------------------
   Fichier : src/modes/coaching/texts/texts.js
   Rôle    : Textes spécifiques au mode Coaching (consignes, répétitions, fin)
   Qui le modifie : Équipe Rédaction / Textes Coaching
-------------------------------------------------- */

/**
 * Identifiants stables de phase — à utiliser pour toute comparaison logique.
 * Ne jamais comparer sur les textes affichés (COACHING_TEXTS.phase[…]).
 */
export const COACHING_PHASE = {
  CONTRACT: 'contract',
  HOLD:     'hold',
  RELEASE:  'release',
};

export const COACHING_TEXTS = {
  phase: {
    [COACHING_PHASE.CONTRACT]: 'Contracte !',
    [COACHING_PHASE.HOLD]:     'Maintiens !',
    [COACHING_PHASE.RELEASE]:  'Relâche !',
  },
  repetition: (current, total) => `Répétition ${current} / ${total}`,
  homeButton: 'Accueil',
  complete: {
    title: 'SÉANCE TERMINÉE',
    message: (total) => `Bravo, tu as terminé les ${total} répétitions.`,
    homeButton: 'Accueil',
  },
};
