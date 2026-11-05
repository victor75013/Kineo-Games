# Guide de Contribution - Kineo Games

Bienvenue sur le dépôt **Kineo-Games**.

L'architecture du projet est conçue selon le principe strict : **Une raison de changer = Un fichier dédié**. Deux développeurs ou designers intervenant sur des domaines différents ne doivent **jamais** modifier le même fichier.

## Règles de contribution

1. **Une branche courte par tâche** :
   - Format de nommage : `<type>/<mode-ou-domaine>-<description-courte>`
   - Exemples :
     - `da/runner-couleur-joueur`
     - `gameplay/coaching-duree-maintien`
     - `texts/runner-game-over`
     - `ui/coaching-jauge-style`

2. **Pull Requests (PR)** :
   - Chaque PR ne doit modifier **que** les fichiers relevant de votre domaine.
   - Ne touchez jamais aux fichiers d'un autre mode ni au moteur central (`src/core/`, `src/main.js`).

3. **Absence de valeurs en dur** :
   - Toute couleur 3D va dans `theme.js`.
   - Tout texte visible va dans `texts.js`.
   - Toute valeur de réglage (vitesse, gravité, durée) va dans `config.js`.
   - Aucun fichier de logique ne doit déclarer de couleur hexadécimale ou de texte littéral.

4. **Vérification avant commit** :
   - Lancez un serveur statique (`python -m http.server 8000`) et vérifiez que votre page charge sans erreur console.
