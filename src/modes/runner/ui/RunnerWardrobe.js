import { createCharacterPicker } from '../../../ui/screens/CharacterPicker.js';

export function createRunnerWardrobe({ onChange, onWeatherChange, onStart, onPlayTransition, onBack }) {
  const dialog = document.getElementById('runner-wardrobe');
  const play = document.getElementById('runner-play');
  const home = document.getElementById('runner-entry-home');
  const back = document.getElementById('runner-weather-back');
  const weather = dialog.querySelector('.runner-weather-control');
  const picker = dialog.querySelector('.wardrobe-portraits');
  const { syncSelection } = createCharacterPicker(picker, onChange);
  let restart = null;

  weather.addEventListener('change', event => onWeatherChange(event.target.value));

  function leave() {
    const afterDefeat = Boolean(restart);
    restart = null;
    dialog.close();
    if (!afterDefeat) onBack();
  }
  home.onclick = back.onclick = leave;
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    leave();
  });

  play.onclick = () => {
    if (!dialog.open) return;
    const replay = restart;
    restart = null;
    dialog.close();
    if (replay) return replay();
    // Audio decoding must never delay the camera or leave a pending start.
    Promise.resolve().then(onPlayTransition).catch(error => console.warn('[Runner Audio]', error));
    onStart();
  };

  function open(onRestart) {
    restart = onRestart;
    home.hidden = Boolean(restart);
    back.hidden = !restart;
    play.textContent = restart ? 'Rejouer' : 'Jouer';
    syncSelection();
    if (restart) dialog.showModal();
    else dialog.show();
  }

  return {
    showAfterDefeat(setting, onRestart) {
      open(onRestart);
      const selected = setting === 'appearance'
        ? picker.querySelector('[aria-pressed="true"]') : weather.querySelector('input:checked');
      selected?.focus({ preventScroll: true });
    },
    show() {
      open(null);
      play.focus({ preventScroll: true });
      window.dispatchEvent(new CustomEvent('runner-wardrobe-show'));
    }
  };
}
