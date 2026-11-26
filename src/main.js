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
import { createPauseScreen } from './ui/screens/PauseScreen.js';
import { setupFullscreenButton } from './ui/screens/FullscreenButton.js';
import { createRunnerMode } from './modes/runner/bootstrap.js';
import { createCoachingMode } from './modes/coaching/bootstrap.js';

// Initialisation du rendu Three.js
const { scene, camera, renderer } = createRenderer();

// Initialisation des boutons globaux et écrans
setupFullscreenButton();
const homeScreen = createHomeScreen();
const pauseScreen = createPauseScreen();

let activeMode = null;

function pauseActiveMode() {
  activeMode?.pause();
}

document.getElementById('pause-btn').onclick = pauseActiveMode;
window.addEventListener('blur', pauseActiveMode);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseActiveMode();
});

function returnHome() {
  if (activeMode && activeMode.stop) {
    activeMode.stop();
  }
  activeMode = null;
  scene.background = null;
  scene.fog = null;

  homeScreen.show({
    onRunnerStart: () => {
      homeScreen.hide();
      activeMode = runner;
      runner.start();
      if (document.hidden || !document.hasFocus()) runner.pause();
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
  pauseScreen,
  onHome: returnHome
});

const coaching = createCoachingMode({
  scene,
  camera,
  pauseScreen,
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
