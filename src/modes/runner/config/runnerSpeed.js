/* --------------------------------------------------
   Fichier : src/modes/runner/config/runnerSpeed.js
   Rôle    : Vitesse de course choisie dans le menu (lent → extrême),
             mémorisée d'une partie à l'autre
   Qui le modifie : Game Designer Runner
-------------------------------------------------- */

import { RUNNER_CONFIG } from './config.js';

// Vitesses de croisière en m/s.
export const RUNNER_SPEEDS = { slow: 11, normal: 13, fast: 15, extreme: 17 };

const STORAGE_KEY = 'kineo.runner.speed';
const DEFAULT_SPEED = 'normal';

function read() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored in RUNNER_SPEEDS ? stored : DEFAULT_SPEED;
  } catch {
    return DEFAULT_SPEED;
  }
}

let current = DEFAULT_SPEED;

export function getRunnerSpeed() {
  return current;
}

// The game reads RUNNER_CONFIG.speedStart every frame, so the chosen
// speed applies from the next run.
export function setRunnerSpeed(name) {
  if (!(name in RUNNER_SPEEDS)) return;
  current = name;
  RUNNER_CONFIG.speedStart = RUNNER_SPEEDS[name];
  try {
    localStorage.setItem(STORAGE_KEY, name);
  } catch {
    // Private browsing: the choice simply lasts for this visit.
  }
}

export function loadRunnerSpeed() {
  setRunnerSpeed(typeof localStorage === 'undefined' ? DEFAULT_SPEED : read());
}
