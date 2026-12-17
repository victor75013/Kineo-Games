export function createPauseScreen() {
  const dialog = document.getElementById('pause-menu');
  const resume = document.getElementById('resume-btn');
  const replay = document.getElementById('pause-replay-btn');
  const home = document.getElementById('pause-home-btn');
  const title = document.getElementById('pause-title');
  const warning = document.getElementById('pause-warning');

  function confirmRestart(confirming) {
    title.textContent = confirming ? 'Recommencer ?' : 'En pause';
    warning.hidden = !confirming;
    home.hidden = confirming;
    resume.textContent = confirming ? 'Annuler' : 'Reprendre';
    replay.textContent = confirming ? 'Oui, recommencer' : 'Recommencer';
    resume.focus();
  }

  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    resume.click();
  });

  return {
    show({ onResume, onRestart, onHome }) {
      resume.onclick = () => {
        if (!warning.hidden) return confirmRestart(false);
        if (document.hasFocus() && !document.hidden) onResume();
      };
      replay.hidden = !onRestart;
      replay.onclick = () => warning.hidden ? confirmRestart(true) : onRestart?.();
      home.onclick = onHome;
      if (!dialog.open) dialog.showModal();
      confirmRestart(false);
    },
    setMessage(text) {
      if (!text) {
        confirmRestart(false);
        return;
      }
      title.textContent = 'Capteur déconnecté';
      warning.textContent = text;
      warning.hidden = false;
      replay.hidden = true;
      home.hidden = false;
      resume.textContent = 'Continuer sans';
      home.textContent = 'Retour au menu';
    },
    hide() {
      if (dialog.open) dialog.close();
    }
  };
}
