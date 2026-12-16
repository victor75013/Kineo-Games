// Leg that wears the IMU sensor. It is chosen on the sensor screen, remembered
// between visits, and followed by the coaching demonstrations.
const storageKey = 'kineo.sensor.leg';
const listeners = new Set();

export const LEG_NAMES = { left: 'gauche', right: 'droite' };

function readSide() {
  try {
    return localStorage.getItem(storageKey) === 'left' ? 'left' : 'right';
  } catch {
    return 'right';
  }
}

let side = readSide();

export function getLegSide() {
  return side;
}

export function setLegSide(next) {
  if (next !== 'left' && next !== 'right' || next === side) return;
  side = next;
  try {
    localStorage.setItem(storageKey, side);
  } catch {
    // Private browsing: the choice only lasts for this visit.
  }
  listeners.forEach(listener => listener(side));
}

export function onLegSideChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
