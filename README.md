# Kineo Games

Jeu web en JavaScript modulaire (ES modules natifs, Three.js via CDN, aucun bundler ni étape de build).

Le jeu comprend deux modes de jeu :
1. **Endless Runner** : course d'obstacles 3D à trois voies (saut, esquive, glissade).
2. **Coaching contraction** : exercice guidé de renforcement / contraction musculaire avec jauge de maintien et phases visuelles.

---

## Démarrage rapide

Lancez simplement un serveur statique dans le dossier racine :

```bash
# Avec Python 3
python -m http.server 8000

# Ou avec npx
npx serve .
```

Ouvrez ensuite [http://localhost:8000](http://localhost:8000) dans votre navigateur.

---

## Arborescence du projet

```text
Kineo-Games/
├── index.html                           # Page unique et structure DOM minimale
├── content/
│   └── common/
│       └── texts.js                     # Textes partagés (titre, boutons globaux, accueil)
├── styles/
│   ├── base.css                         # Reset CSS et styles globaux
│   ├── menus.css                        # Styles des menus partagés (overlay, pause, game over)
│   ├── theme.css                        # Variables générales de l'interface
│   ├── runner/
│   │   ├── variables.css                # Variables CSS du Runner
│   │   └── runner.css                   # Styles du HUD du Runner
│   └── coaching/
│       ├── variables.css                # Variables CSS du Coaching
│       └── coaching.css                 # Styles de la jauge et de l'UI de contraction
├── assets/
│   ├── runner/                          # Assets (art, audio) spécifiques au Runner
│   └── coaching/                        # Assets (art, audio) spécifiques au Coaching
├── src/
│   ├── main.js                          # Assembleur immutable (sélection et démarrage des modes)
│   ├── core/
│   │   ├── three.js                     # Import unique de Three.js
│   │   ├── renderer.js                  # Initialisation neutre de la scène et du WebGLRenderer
│   │   ├── loop.js                      # Boucle de rendu générique requestAnimationFrame
│   │   └── storage.js                   # Sauvegarde du record dans le localStorage
│   ├── ui/
│   │   └── screens/
│   │       ├── HomeScreen.js            # Écran d'accueil neutre (choix du mode)
│   │       └── FullscreenButton.js      # Gestion du bouton plein écran
│   └── modes/
│       ├── runner/                      # TOUT le mode Endless Runner
│       │   ├── bootstrap.js             # Assemblage du Runner
│       │   ├── theme/theme.js           # Couleurs 3D et brouillard
│       │   ├── camera/camera.js         # Configuration et suivi de la caméra
│       │   ├── lights/lights.js         # Éclairage 3D
│       │   ├── config/config.js         # Vitesse, gravité, obstacles, dimensions
│       │   ├── texts/texts.js           # Textes HUD, Game Over, Pause
│       │   ├── entities/
│       │   │   ├── PlayerMesh.js        # Modèle 3D du joueur (visuel seul)
│       │   │   ├── TrackMesh.js         # Modèle 3D de la piste et piliers
│       │   │   └── ObstacleMesh.js      # Modèles 3D des obstacles
│       │   ├── logic/
│       │   │   ├── PlayerLogic.js       # Logique de saut, glissade, voies
│       │   │   ├── TrackLogic.js        # Défilement infini de la piste
│       │   │   ├── ObstacleLogic.js     # Génération aléatoire d'obstacles
│       │   │   ├── CollisionLogic.js    # Calculs purs d'intersection AABB
│       │   │   └── RunnerGame.js        # Machine d'état (partie, pause, game over)
│       │   ├── input/RunnerInput.js     # Écoute clavier
│       │   └── ui/
│       │       ├── HudRunner.js         # Score en direct
│       │       ├── PauseScreen.js       # Écran de pause
│       │       └── GameOverScreen.js    # Écran de fin
│       └── coaching/                    # TOUT le mode Coaching contraction
│           ├── bootstrap.js             # Assemblage du Coaching
│           ├── theme/theme.js           # Couleurs 3D de coaching
│           ├── camera/camera.js         # Cadrage caméra fixe
│           ├── lights/lights.js         # Éclairage 3D
│           ├── config/config.js         # Répétitions, durée maintien, tremblements
│           ├── texts/texts.js           # Textes des consignes
│           ├── entities/CoachMesh.js    # Modèle 3D du personnage
│           ├── logic/CoachingLogic.js   # Machine d'état (contract, hold, release, countdown)
│           ├── input/CoachingInput.js   # Entrées (espace / clic / appui long)
│           └── ui/
│               ├── CoachingScreen.js    # Jauge, consigne active et répétitions
│               └── CoachingCompleteScreen.js # Félicitations de fin
```

---

## Tableau « Je veux changer X → Je modifie UNIQUEMENT ce fichier »

| Domaine de modification | Fichier à modifier | Propriétaire naturel |
| :--- | :--- | :--- |
| **Couleurs 3D / Brouillard (Runner)** | `src/modes/runner/theme/theme.js` | `@da-3d-runner` |
| **Couleurs 3D (Coaching)** | `src/modes/coaching/theme/theme.js` | `@da-3d-coaching` |
| **Position / angle / suivi de caméra (Runner)** | `src/modes/runner/camera/camera.js` | `@da-3d-runner` |
| **Cadrage caméra (Coaching)** | `src/modes/coaching/camera/camera.js` | `@da-3d-coaching` |
| **Lumières 3D (Runner)** | `src/modes/runner/lights/lights.js` | `@da-3d-runner` |
| **Lumières 3D (Coaching)** | `src/modes/coaching/lights/lights.js` | `@da-3d-coaching` |
| **Apparence / Forme du joueur (Runner)** | `src/modes/runner/entities/PlayerMesh.js` | `@da-3d-runner` |
| **Apparence / Forme de la piste (Runner)** | `src/modes/runner/entities/TrackMesh.js` | `@da-3d-runner` |
| **Apparence / Forme des obstacles (Runner)** | `src/modes/runner/entities/ObstacleMesh.js` | `@da-3d-runner` |
| **Apparence / Forme du personnage Coaching** | `src/modes/coaching/entities/CoachMesh.js` | `@da-3d-coaching` |
| **Paramètres de gameplay Runner (vitesse, gravité, saut...)** | `src/modes/runner/config/config.js` | `@gamedesign-runner` |
| **Paramètres Coaching (nombre répétitions, durée maintien...)** | `src/modes/coaching/config/config.js` | `@gamedesign-coaching` |
| **Textes du Runner (HUD, Game Over, Pause)** | `src/modes/runner/texts/texts.js` | `@writer-runner` |
| **Textes des consignes Coaching** | `src/modes/coaching/texts/texts.js` | `@writer-coaching` |
| **Textes communs (titre, boutons globaux, accueil)** | `content/common/texts.js` | `@content-lead` |
| **Écran de score / HUD (Runner)** | `src/modes/runner/ui/HudRunner.js` | `@da-interface-runner` |
| **Écran Pause (Runner)** | `src/modes/runner/ui/PauseScreen.js` | `@da-interface-runner` |
| **Écran Game Over (Runner)** | `src/modes/runner/ui/GameOverScreen.js` | `@da-interface-runner` |
| **Écran d'accueil (Choix de mode)** | `src/ui/screens/HomeScreen.js` | `@front-integrator` |
| **Jauge & consignes de contraction (Coaching)** | `src/modes/coaching/ui/CoachingScreen.js` | `@da-interface-coaching` |
| **Écran de fin de séance (Coaching)** | `src/modes/coaching/ui/CoachingCompleteScreen.js` | `@da-interface-coaching` |
| **CSS & couleurs de l'UI Runner** | `styles/runner/variables.css` & `styles/runner/runner.css` | `@da-interface-runner` |
| **CSS & couleurs de la jauge Coaching** | `styles/coaching/variables.css` & `styles/coaching/coaching.css` | `@da-interface-coaching` |
| **Gestion des touches du Runner** | `src/modes/runner/input/RunnerInput.js` | `@gameplay-runner` |
| **Gestion des entrées Coaching (clavier/souris)** | `src/modes/coaching/input/CoachingInput.js` | `@gameplay-coaching` |
| **Logique de physique / saut / glissade (Runner)** | `src/modes/runner/logic/PlayerLogic.js` | `@gameplay-runner` |
| **Algorithme de détection de collision** | `src/modes/runner/logic/CollisionLogic.js` | `@gameplay-runner` |
| **Logique de spawn des obstacles** | `src/modes/runner/logic/ObstacleLogic.js` | `@gameplay-runner` |
| **Défilement infini de la piste (Runner)** | `src/modes/runner/logic/TrackLogic.js` | `@gameplay-runner` |
| **Machine d'état du Runner (partie, pause, fin)** | `src/modes/runner/logic/RunnerGame.js` | `@gameplay-runner` |
| **Machine d'état du Coaching** | `src/modes/coaching/logic/CoachingLogic.js` | `@gameplay-coaching` |
| **Bouton plein écran global** | `src/ui/screens/FullscreenButton.js` | `@front-integrator` |
| **Sauvegarde / Stockage du record** | `src/core/storage.js` | `@engine-core` |

---

## Éléments partagés conservés & justifications

Les seuls éléments partagés sont regroupés dans `src/core/` et sont **strictement neutres** :
1. `src/core/three.js` : Wrapper d'import CDN unique de Three.js (exigence technique du projet).
2. `src/core/renderer.js` : Instanciation du `WebGLRenderer` et gestion de l'événement `resize` de la fenêtre du navigateur.
3. `src/core/loop.js` : Boucle d'animation principale `requestAnimationFrame` pilotant le mode actif sans savoir ce qu'il contient.
4. `src/core/storage.js` : Persistance générique du record en local (accès à `localStorage`).
5. `src/main.js` : Assembleur immutable qui se contente de créer les deux modes et de permuter entre eux au clic utilisateur.
