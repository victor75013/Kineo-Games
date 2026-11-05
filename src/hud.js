export function createHud() {
  const hud = document.getElementById('hud');
  const overlay = document.getElementById('overlay');
  const button = document.getElementById('btn');

  return {
    showScore(score) {
      hud.textContent = `${Math.floor(score)} m`;
    },

    showPlaying() {
      overlay.style.display = 'none';
    },

    showGameOver(score, bestScore, onRestart) {
      overlay.innerHTML = `<h1>GAME OVER</h1>
        <p>Score : <b>${score} m</b></p><p>Record : ${bestScore} m</p>
        <button id="btn">Rejouer</button><p>(Entrée ou Espace)</p>`;
      overlay.style.display = 'flex';
      document.getElementById('btn').onclick = onRestart;
    },

    onStart(onStart) {
      button.onclick = onStart;
    }
  };
}
