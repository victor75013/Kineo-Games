/* --------------------------------------------------
   Fichier : src/modes/runner/ui/HudRunner.js
   Rôle    : Affichage tête haute (score en mètres)
   Qui le modifie : Direction Artistique Interface / Intégrateur UI
-------------------------------------------------- */

import { RUNNER_TEXTS } from '../texts/texts.js';
import { calculateRunnerScore } from '../logic/RunnerScore.js';

export function createHudRunner() {
  const hudElement = document.getElementById('hud');
  const goldElement = document.getElementById('runner-gold');
  const goldCount = document.getElementById('runner-gold-count');
  const fpsElement = document.getElementById('runner-fps');
  const sensor = document.getElementById('runner-sensor');
  const sensorStatus = document.getElementById('runner-sensor-status');
  const sensorAlert = document.getElementById('runner-sensor-alert');
  let sensorConnected = false;
  let startedWithSensor = false;
  let fpsElapsed = null;
  let fpsFrames = 0;
  let displayedMeters;
  let displayedGold;

  function showSensorStatus() {
    sensorStatus.toggleAttribute('data-connected', sensorConnected);
    sensorStatus.textContent = sensorConnected ? RUNNER_TEXTS.sensorConnected : RUNNER_TEXTS.sensorDisconnected;
  }

  return {
    showScore(distance, gold) {
      const meters = Math.floor(distance);
      if (meters === displayedMeters && gold === displayedGold) return;
      hudElement.textContent = RUNNER_TEXTS.score(calculateRunnerScore(distance, gold), distance);
      if (gold !== displayedGold) goldCount.textContent = String(gold);
      displayedMeters = meters;
      displayedGold = gold;
    },
    setVisible(visible) {
      hudElement.style.display = visible ? 'block' : 'none';
      goldElement.hidden = !visible;
      sensor.hidden = !visible;
      startedWithSensor = visible && sensorConnected;
      sensorAlert.textContent = '';
      if (visible) showSensorStatus();
    },
    setSensorConnected(connected) {
      if (sensorConnected === connected) return;
      sensorConnected = connected;
      if (sensor.hidden) return;
      showSensorStatus();
      sensorAlert.textContent = !connected && startedWithSensor ? RUNNER_TEXTS.sensorConnectionLost : '';
    },
    setFpsVisible(visible) {
      fpsElement.hidden = !visible;
      fpsElement.textContent = '— FPS';
      fpsElapsed = null;
      fpsFrames = 0;
    },
    updateFps(frameTime) {
      if (fpsElement.hidden || document.hidden) return;
      if (fpsElapsed === null) {
        fpsElapsed = 0;
        return;
      }

      fpsElapsed += frameTime;
      fpsFrames += 1;
      if (fpsElapsed < 0.5) return;

      const label = `${Math.round(fpsFrames / fpsElapsed)} FPS`;
      if (fpsElement.textContent !== label) fpsElement.textContent = label;
      fpsElapsed = 0;
      fpsFrames = 0;
    }
  };
}

