export function calculateRunnerScore(distance, gold) {
  return Math.floor(distance) + gold * 10;
}
