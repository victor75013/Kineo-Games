export function createPauseScreen() {
  const dialog = document.getElementById('pause-menu');
  const resume = document.getElementById('resume-btn');
  const replay = document.getElementById('pause-replay-btn');
  const home = document.getElementById('pause-home-btn');

  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    resume.click();
  });

  return {
    show({ onResume, onRestart, onHome }) {
      resume.onclick = () => {
        if (document.hasFocus() && !document.hidden) onResume();
      };
      replay.hidden = !onRestart;
      replay.onclick = onRestart ?? null;
      home.onclick = onHome;
      if (!dialog.open) dialog.showModal();
    },
    hide() {
      if (dialog.open) dialog.close();
    }
  };
}
