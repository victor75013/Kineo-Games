const RUNNER_SCORES_KEY = 'runnerScores';
let unsavedScores = [];

function readSavedScores() {
  try {
    const scores = JSON.parse(localStorage.getItem(RUNNER_SCORES_KEY));
    if (Array.isArray(scores)) {
      return scores.filter(entry =>
        Number.isSafeInteger(entry?.score) && entry.score >= 0 &&
        typeof entry.character === 'string' && entry.character.length > 0 &&
        typeof entry.date === 'string' && Number.isFinite(Date.parse(entry.date)));
    }
  } catch {
    // Keep session results available when browser storage cannot be read.
  }
  return [];
}

export function loadTopRunnerScores() {
  return [...readSavedScores(), ...unsavedScores]
    .sort((a, b) => b.score - a.score || Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 5);
}

export function saveRunnerScore(score, character) {
  unsavedScores.push({ score, character, date: new Date().toISOString() });
  try {
    localStorage.setItem(RUNNER_SCORES_KEY, JSON.stringify([...readSavedScores(), ...unsavedScores]));
    unsavedScores = [];
  } catch {
    // Keep the results available for this session.
  }
}
