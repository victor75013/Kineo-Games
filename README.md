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

```
index.html            page unique
lancer-jeu.bat        lance le serveur local (Windows)
content/texts.js      TEXTES : titres, boutons, messages
styles/               CSS de l'interface (theme.css = couleurs 2D)
assets/               art, audio, polices (vide pour l'instant)
src/
  theme.js            DA 3D : couleurs et lumières de la scène
  main.js             assemblage des composants
  core/               config.js (difficulté), game.js (état, score), loop.js,
                      scene.js, storage.js, three.js (import unique de Three.js)
  gameplay/           player.js, obstacles.js, collision.js, track.js, coaching.js
  input/              input.js (runner), coachingInput.js (barre Espace)
  ui/                 hud.js (écrans, score, boutons)
```

Les paramètres de difficulté sont centralisés dans `src/core/config.js`.

### Qui touche à quoi

| Domaine | Fichiers |
| --- | --- |
| DA (3D) | `src/theme.js`, `assets/` |
| DA (interface) | `styles/` |
| Titres et textes | `content/texts.js` |
| Logique de jeu | `src/core/`, `src/gameplay/`, `src/input/` |
| Interface (code) | `src/ui/` |

Voir `CONTRIBUTING.md` pour le workflow Git.

## Modes de jeu

L'écran d'accueil permet de choisir entre :

- **Endless Runner** : déplacement sur trois voies, saut, glissade et obstacles.
- **Coaching contraction** : 10 répétitions. Maintenir la barre Espace pendant
  5 secondes jusqu'à remplir la jauge, puis relâcher pour passer à la répétition
  suivante.
