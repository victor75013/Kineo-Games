const defaultActivationAdc = 3500;
const activationByExercise = new Map([
  ['kneeExtension', 1600],
  ['miniSquat', 2700],
  ['stepUp', 3500],
  ['squat', 3500],
  ['singleSquat', 1500],
  ['stepDown', 2400],
  ['landing', 3200],
  ['lunge', 2800],
  ['standingCurl', 3500],
  ['bridge', 3500],
  ['bandCurl', 3500],
  ['deadlift', 3000],
  ['singleDeadlift', 3000],
  ['eccentricCurl', 1300]
]);
const releaseConfirmMs = 180;

export function getEmgActivationAdc(exerciseKey) {
  return activationByExercise.get(exerciseKey) ?? defaultActivationAdc;
}

export function emgEffort(adc, activationAdc = defaultActivationAdc) {
  return Number(adc > activationAdc);
}

export function confirmEmgRelease(workout, met, now) {
  if (!met) {
    workout.thresholdSince = undefined;
    return false;
  }
  workout.thresholdSince ??= now;
  if (now - workout.thresholdSince < releaseConfirmMs) return false;
  workout.thresholdSince = undefined;
  return true;
}
