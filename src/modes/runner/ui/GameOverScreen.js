// The same picker handles the first start and a replay, including keyboard focus.
export function showRunnerResult(result) {
  const panel = document.getElementById('runner-result');
  panel.hidden = !result;
  document.getElementById('runner-wardrobe-title').textContent = result ? 'Course terminée !' : 'Ta course';
  document.getElementById('runner-play').textContent = result ? 'Rejouer' : 'Jouer';
  if (!result) return;
  document.getElementById('result-points').textContent = result.score.toLocaleString('fr-FR');
  document.getElementById('result-distance').textContent = result.distance.toLocaleString('fr-FR') + ' m';
  document.getElementById('result-coins').textContent = result.gold.toLocaleString('fr-FR');
}
