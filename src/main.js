/* --------------------------------------------------
   Fichier : src/main.js
   Rôle    : Point d'entrée & assembleur immutable.
             Sélectionne et orchestre les modes sans jamais contenir de logique de jeu,
             ni couleur, ni texte, ni dimension.
   Qui le modifie : Architecte / Intégrateur Système
-------------------------------------------------- */

import { createRenderer } from './core/renderer.js';
import { startEngineLoop } from './core/loop.js';
import { createPauseScreen } from './ui/screens/PauseScreen.js';
import { createHomeScreen } from './ui/screens/HomeScreen.js';
import { setupAudioSettings } from './ui/screens/AudioSettings.js';
import { setupMenuNavigation } from './ui/screens/MenuNavigation.js';
import { setupFullscreenButton } from './ui/screens/FullscreenButton.js';
import { createRunnerMode } from './modes/runner/bootstrap.js';
import { createRunnerWardrobe } from './modes/runner/ui/RunnerWardrobe.js';
import { createCoachingMode } from './modes/coaching/bootstrap.js';
import { createImuConnectionModel, createImuDebugWindow } from './features/imu/index.js';
import { createEmgConnection } from './features/emg/EmgConnection.js';

// Initialisation du rendu Three.js
const { scene, camera, renderer, adjustRenderScale, updateShadowCadence } = createRenderer();

// Initialisation des boutons globaux et écrans
setupFullscreenButton();
setupMenuNavigation();
const imuConnection = createImuConnectionModel();
const emgConnection = createEmgConnection();
let imuDebug;
const homeScreen = createHomeScreen(imuConnection, emgConnection, () => {
  if (!imuDebug) {
    imuDebug = createImuDebugWindow({ onCalibrate: imuConnection.calibrate });
    imuConnection.subscribe(imuDebug.update);
  }
  imuDebug.open();
  imuDebug.update(imuConnection.getState());
});

const pauseScreen = createPauseScreen();
const pauseButton = document.getElementById('pause-btn');
const pauseDialog = document.getElementById('pause-menu');
let activeMode = null;

function pauseActiveMode() {
  activeMode?.pause();
}

pauseButton.onclick = pauseActiveMode;
window.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || event.defaultPrevented || !activeMode) return;
  if (event.repeat && pauseDialog.open) {
    event.preventDefault();
    return;
  }
  if (event.repeat || document.querySelector('dialog[open]') || !pauseButton.getClientRects().length) return;
  event.preventDefault();
  pauseActiveMode();
});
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
    onRunnerStart: async () => {
      if (activeMode) return;
      activeMode = runner;
      runner.playMenu();
      await homeScreen.enterRunner(runner.preview, runner.enterPreview);
      if (activeMode !== runner) return;
      homeScreen.hide();
      runnerWardrobe.show();
    },
    onCoachingStart: () => {
      runner.stopAudio();
      homeScreen.hide();
      activeMode = coaching;
      coaching.start();
    }
  });

  runner.playMenu();
}

// Initialisation des modes indépendants
const runner = createRunnerMode({
  scene,
  camera,
  renderer,
  pauseScreen,
  getImuSample: imuConnection.getTelemetry,
  subscribeImu: imuConnection.subscribe,
  onResult: result => runnerWardrobe.show(result),
  onHome: returnHome
});
setupAudioSettings(runner);

const runnerWardrobe = createRunnerWardrobe({
  onChange: runner.refreshOutfit,
  onWeatherChange: runner.selectWeather,
  onBeforeStart: homeScreen.calibrateRunner,
  onStart: runner.startFromAppearance,
  onPlayTransition: runner.playStartTransition,
  onBack: returnHome
});

const coaching = createCoachingMode({
  scene,
  camera,
  pauseScreen,
  getOrientation: imuConnection.getOrientation,
  emgConnection,
  onHome: returnHome
});

let wasConnectedInRunner = false;
imuConnection.subscribe(state => {
  if (activeMode !== runner) {
    wasConnectedInRunner = state.status === 'connected';
    return;
  }
  if (state.status === 'connected') {
    wasConnectedInRunner = true;
    return;
  }
  if (wasConnectedInRunner && (state.status === 'reconnecting' || state.status === 'idle')) {
    wasConnectedInRunner = false;
    if (!runner.isPaused()) runner.pause();
    pauseScreen.setMessage('Voulez-vous continuer à jouer sans capteur ?');
  }
});

// Par défaut au démarrage : on affiche l'écran d'accueil
returnHome();

// Démarrage de la boucle de rendu
startEngineLoop({
  renderer,
  scene,
  camera,
  adjustRenderScale,
  updateShadowCadence,
  getActiveMode: () => activeMode
});
