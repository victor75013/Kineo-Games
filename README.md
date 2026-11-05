# Endless Runner 3D

## Lancement

Le projet utilise des modules JavaScript. Il ne faut pas ouvrir `index.html` par
double-clic, car le navigateur bloque les imports de modules en mode `file://`.

### Méthode Windows recommandée

Double-cliquer sur `lancer-jeu.bat`. Le script démarre le serveur et ouvre le jeu
automatiquement.

### Méthode manuelle

Depuis ce dossier, exécuter :

```powershell
python -m http.server 8000
```

Puis ouvrir <http://localhost:8000/index.html>.

## Organisation

- `src/scene.js` : scène Three.js, caméra, éclairage et redimensionnement.
- `src/track.js` : piste et recyclage des segments.
- `src/player.js` : modèle du joueur, voies, saut et glissade.
- `src/obstacles.js` : modèles et génération des obstacles.
- `src/collision.js` : détection des collisions.
- `src/input.js` : traduction des touches en commandes.
- `src/game.js` : état de la partie, vitesse, score et cycle de vie.
- `src/storage.js` : sauvegarde du meilleur score.
- `src/hud.js` : affichage du score et des écrans de jeu.
- `src/loop.js` : boucle d'animation et rendu.
- `src/main.js` : assemblage des composants.
- `src/coaching.js` : mode coaching de contraction et personnage statique.
- `src/coachingInput.js` : maintien et relâchement de la barre Espace.

Les paramètres de difficulté sont centralisés dans `src/config.js`.

## Modes de jeu

L'écran d'accueil permet de choisir entre :

- **Endless Runner** : déplacement sur trois voies, saut, glissade et obstacles.
- **Coaching contraction** : 10 répétitions. Maintenir la barre Espace pendant
  5 secondes jusqu'à remplir la jauge, puis relâcher pour passer à la répétition
  suivante.
