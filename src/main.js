/* --------------------------------------------------
   Fichier : src/main.js
   Rôle    : Point d'entrée & assembleur immutable.
             Sélectionne et orchestre les modes sans jamais contenir de logique de jeu,
             ni couleur, ni texte, ni dimension.
   Qui le modifie : Architecte / Intégrateur Système
-------------------------------------------------- */

import { createRenderer } from './core/renderer.js';
import { startEngineLoop } from './core/loop.js';
import { createHomeScreen } from './ui/screens/HomeScreen.js';
import { setupFullscreenButton } from './ui/screens/FullscreenButton.js';
import { createRunnerMode } from './modes/runner/bootstrap.js';
import { createCoachingMode } from './modes/coaching/bootstrap.js';

// Initialisation du rendu Three.js
const { scene, camera, renderer } = createRenderer();

// Initialisation des boutons globaux et écrans
setupFullscreenButton();
const homeScreen = createHomeScreen();

let activeMode = null;

function returnHome() {
  if (activeMode && activeMode.stop) {
    activeMode.stop();
  }
  activeMode = null;
  scene.background = null;
  scene.fog = null;

  homeScreen.show({
    onRunnerStart: async () => {
      if (activeMode) return;
      activeMode = runner;
      runner.preview();
      await homeScreen.enterRunner(runner.start);
      homeScreen.hide();
    },
    onCoachingStart: () => {
      homeScreen.hide();
      activeMode = coaching;
      coaching.start();
    }
  });
}

// Initialisation des modes indépendants
const runner = createRunnerMode({
  scene,
  camera,
  onHome: returnHome
});

const coaching = createCoachingMode({
  scene,
  camera,
  onHome: returnHome
});

// Par défaut au démarrage : on affiche l'écran d'accueil
returnHome();

// Démarrage de la boucle de rendu
startEngineLoop({
  renderer,
  scene,
  camera,
  getActiveMode: () => activeMode
});
