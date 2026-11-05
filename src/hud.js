export function createHud() {
  const hud = document.getElementById('hud');
  const overlay = document.getElementById('overlay');
  const coachingUi = document.getElementById('coaching-ui');
  const coachingPhase = document.getElementById('coaching-phase');
  const coachingReps = document.getElementById('coaching-reps');
  const coachingGaugeFill = document.getElementById('coaching-gauge-fill');
  const fullscreenButton = document.getElementById('fullscreen-btn');
  const pauseButton = document.getElementById('pause-btn');
  let coachingStart = () => {};

  function updateFullscreenLabel() {
    fullscreenButton.textContent = document.fullscreenElement
      ? 'Quitter le plein écran'
      : 'Plein écran';
  }

  fullscreenButton.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (error) {
      fullscreenButton.textContent = 'Plein écran indisponible';
    }
  });
  document.addEventListener('fullscreenchange', updateFullscreenLabel);

  return {
    showScore(score) {
      hud.textContent = `${Math.floor(score)} m`;
    },

    showPlaying() {
      overlay.style.display = 'none';
      coachingUi.style.display = 'none';
      pauseButton.style.display = 'block';
    },

    showPaused(onResume, onRestart, onHome) {
      pauseButton.style.display = 'none';
      overlay.innerHTML = `<h1>PAUSE</h1>
        <div class="overlay-actions pause-actions">
          <button id="resume-btn" type="button">Revenir à la partie</button>
          <button id="pause-replay-btn" type="button">Rejouer</button>
          <button id="pause-home-btn" type="button">Accueil</button>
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
      overlay.innerHTML = `<h1>CHOISIS TON MODE</h1>
        <div class="mode-actions">
          <button id="runner-btn" type="button">Endless Runner</button>
          <button id="coaching-btn" type="button">Coaching contraction</button>
        </div>`;
      overlay.style.display = 'flex';
      coachingUi.style.display = 'none';
      pauseButton.style.display = 'none';
      document.getElementById('runner-btn').onclick = onRunnerStart;
      document.getElementById('coaching-btn').onclick = coachingStart;
    },

    showGameOver(score, bestScore, onRestart, onHome) {
      overlay.innerHTML = `<h1>GAME OVER</h1>
        <p>Score : <b>${score} m</b></p><p>Record : ${bestScore} m</p>
        <div class="overlay-actions">
          <button id="replay-btn">Rejouer</button>
          <button id="home-btn">Accueil</button>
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
      coachingReps.textContent = `Répétition ${repetition} / ${totalRepetitions}`;
      coachingPhase.textContent = phase;
      coachingGaugeFill.style.width = `${progress * 100}%`;
      document.getElementById('coaching-home-btn').onclick = onHome;
      pauseButton.style.display = 'none';
    },

    showCoachingComplete(onHome) {
      coachingUi.style.display = 'none';
      overlay.innerHTML = `<h1>SÉANCE TERMINÉE</h1>
        <p>Bravo, tu as terminé les 10 répétitions.</p>
        <button id="coaching-complete-home-btn" type="button">Accueil</button>`;
      overlay.style.display = 'flex';
      pauseButton.style.display = 'none';
      document.getElementById('coaching-complete-home-btn').onclick = onHome;
    },

    updateCoaching(repetition, totalRepetitions, phase, progress) {
      coachingReps.textContent = `Répétition ${repetition} / ${totalRepetitions}`;
      coachingPhase.textContent = phase;
      coachingGaugeFill.style.width = `${progress * 100}%`;
    }
  };
}
