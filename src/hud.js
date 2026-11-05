export function createHud() {
  const hud = document.getElementById('hud');
  const overlay = document.getElementById('overlay');

  return {
    showScore(score) {
      hud.textContent = `${Math.floor(score)} m`;
    },

    showPlaying() {
      overlay.style.display = 'none';
    },

    showHome(onStart) {
      overlay.innerHTML = `<h1>ENDLESS RUNNER</h1>
        <p>← → : changer de voie &nbsp;|&nbsp; ↑ : sauter &nbsp;|&nbsp; ↓ : glisser</p>
        <button id="btn">Jouer</button>`;
      overlay.style.display = 'flex';
      document.getElementById('btn').onclick = onStart;
    },

    showGameOver(score, bestScore, onRestart, onHome) {
      overlay.innerHTML = `<h1>GAME OVER</h1>
        <p>Score : <b>${score} m</b></p><p>Record : ${bestScore} m</p>
        <div class="overlay-actions">
          <button id="replay-btn">Rejouer</button>
          <button id="home-btn">Accueil</button>
        </div>`;
      overlay.style.display = 'flex';
      document.getElementById('replay-btn').onclick = onRestart;
      document.getElementById('home-btn').onclick = onHome;
    },

    onStart(onStart) {
      document.getElementById('btn').onclick = onStart;
    }
  };
}
