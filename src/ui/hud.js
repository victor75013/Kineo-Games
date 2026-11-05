import { TEXTS } from '../../content/texts.js';

export function createHud() {
  const hud = document.getElementById('hud');
  const overlay = document.getElementById('overlay');
  const coachingUi = document.getElementById('coaching-ui');
  const coachingPhase = document.getElementById('coaching-phase');
  const coachingReps = document.getElementById('coaching-reps');
  const coachingGaugeFill = document.getElementById('coaching-gauge-fill');
  const fullscreenButton = document.getElementById('fullscreen-btn');
  const pauseButton = document.getElementById('pause-btn');
  const coachingHomeButton = document.getElementById('coaching-home-btn');
  let coachingStart = () => {};

  document.title = TEXTS.pageTitle;
  pauseButton.textContent = TEXTS.hud.pauseButton;
  coachingHomeButton.textContent = TEXTS.coaching.homeButton;

  function updateFullscreenLabel() {
    fullscreenButton.textContent = document.fullscreenElement
      ? TEXTS.hud.fullscreenExit
      : TEXTS.hud.fullscreenEnter;
  }
  updateFullscreenLabel();

  fullscreenButton.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (error) {
      fullscreenButton.textContent = TEXTS.hud.fullscreenUnavailable;
    }
  });
  document.addEventListener('fullscreenchange', updateFullscreenLabel);

  return {
    showScore(score) {
      hud.textContent = TEXTS.hud.score(score);
    },

    showPlaying() {
      overlay.style.display = 'none';
      coachingUi.style.display = 'none';
      pauseButton.style.display = 'block';
    },

    showPaused(onResume, onRestart, onHome) {
      pauseButton.style.display = 'none';
      overlay.innerHTML = `<h1>${TEXTS.pause.title}</h1>
        <div class="overlay-actions pause-actions">
          <button id="resume-btn" type="button">${TEXTS.pause.resume}</button>
          <button id="pause-replay-btn" type="button">${TEXTS.pause.replay}</button>
          <button id="pause-home-btn" type="button">${TEXTS.pause.home}</button>
        </div>`;
      overlay.style.display = 'flex';
      document.getElementById('resume-btn').onclick = onResume;
      document.getElementById('pause-replay-btn').onclick = onRestart;
      document.getElementById('pause-home-btn').onclick = onHome;
    },

    onPause(onPause) {
      pauseButton.onclick = onPause;
    },

    showHome(onRunnerStart, onCoachingStart) {
      if (onCoachingStart) coachingStart = onCoachingStart;
      overlay.innerHTML = `<h1>${TEXTS.home.title}</h1>
        <div class="mode-actions">
          <button id="runner-btn" type="button">${TEXTS.home.runnerButton}</button>
          <button id="coaching-btn" type="button">${TEXTS.home.coachingButton}</button>
        </div>`;
      overlay.style.display = 'flex';
      coachingUi.style.display = 'none';
      pauseButton.style.display = 'none';
      document.getElementById('runner-btn').onclick = onRunnerStart;
      document.getElementById('coaching-btn').onclick = coachingStart;
    },

    showGameOver(score, bestScore, onRestart, onHome) {
      overlay.innerHTML = `<h1>${TEXTS.gameOver.title}</h1>
        <p>${TEXTS.gameOver.score(score)}</p><p>${TEXTS.gameOver.record(bestScore)}</p>
        <div class="overlay-actions">
          <button id="replay-btn">${TEXTS.gameOver.replay}</button>
          <button id="home-btn">${TEXTS.gameOver.home}</button>
        </div>`;
      overlay.style.display = 'flex';
      coachingUi.style.display = 'none';
      pauseButton.style.display = 'none';
      document.getElementById('replay-btn').onclick = onRestart;
      document.getElementById('home-btn').onclick = onHome;
    },

    showCoaching(repetition, totalRepetitions, phase, progress, onHome) {
      overlay.style.display = 'none';
      coachingUi.style.display = 'flex';
      coachingReps.textContent = TEXTS.coaching.repetition(repetition, totalRepetitions);
      coachingPhase.textContent = phase;
      coachingGaugeFill.style.width = `${progress * 100}%`;
      document.getElementById('coaching-home-btn').onclick = onHome;
      pauseButton.style.display = 'none';
    },

    showCoachingComplete(onHome, totalRepetitions) {
      coachingUi.style.display = 'none';
      overlay.innerHTML = `<h1>${TEXTS.coaching.complete.title}</h1>
        <p>${TEXTS.coaching.complete.message(totalRepetitions)}</p>
        <button id="coaching-complete-home-btn" type="button">${TEXTS.coaching.complete.homeButton}</button>`;
      overlay.style.display = 'flex';
      pauseButton.style.display = 'none';
      document.getElementById('coaching-complete-home-btn').onclick = onHome;
    },

    updateCoaching(repetition, totalRepetitions, phase, progress) {
      coachingReps.textContent = TEXTS.coaching.repetition(repetition, totalRepetitions);
      coachingPhase.textContent = phase;
      coachingGaugeFill.style.width = `${progress * 100}%`;
    }
  };
}
