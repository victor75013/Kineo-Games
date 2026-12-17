import { showRunnerResult } from './GameOverScreen.js';
import { createCharacterPicker } from '../../../ui/screens/CharacterPicker.js';
import { RUNNER_TEXTS } from '../texts/texts.js';
import { getRunnerSpeed, loadRunnerSpeed, setRunnerSpeed } from '../config/runnerSpeed.js';

export function createRunnerWardrobe({ onChange, onWeatherChange, onStart, onBeforeStart, onPlayTransition, onBack }) {
  const dialog = document.getElementById('runner-wardrobe');
  const play = document.getElementById('runner-play');
  const home = document.getElementById('runner-entry-home');
  const tutorial = document.getElementById('runner-tutorial');
  const tutorialButton = document.getElementById('runner-tutorial-open');
  const weather = dialog.querySelector('.runner-weather-control');
  const weatherLegend = weather.querySelector('legend');
  const weatherLabel = weatherLegend.textContent;
  const weatherOptions = weather.querySelector('.runner-weather-options');
  const picker = dialog.querySelector('.wardrobe-portraits');
  const { syncSelection } = createCharacterPicker(picker, onChange);

  weather.addEventListener('change', event => onWeatherChange(event.target.value));

  // Running speed, remembered between visits.
  const speed = dialog.querySelector('.runner-speed-control');
  loadRunnerSpeed();
  const syncSpeed = () => {
    const chosen = speed.querySelector(`input[value="${getRunnerSpeed()}"]`);
    if (chosen) chosen.checked = true;
  };
  syncSpeed();
  speed.addEventListener('change', event => setRunnerSpeed(event.target.value));
  window.addEventListener('runner-landscape-change', ({ detail: { ruined } }) => {
    weather.disabled = ruined;
    weatherOptions.hidden = ruined;
    weatherLegend.textContent = ruined ? RUNNER_TEXTS.ruinedLandscape : weatherLabel;
  });

  function leave() {
    dialog.close();
    onBack();
  }
  home.onclick = leave;
  tutorialButton.onclick = () => tutorial.showModal();
  tutorial.addEventListener('keydown', event => {
    if (event.key === 'Escape') event.stopPropagation();
  });
  dialog.addEventListener('keydown', event => {
    if (event.target === play && !event.repeat && ['ArrowUp', 'KeyW'].includes(event.code)) {
      event.preventDefault();
      play.click();
      return;
    }
    if (event.key !== 'Escape') return;
    event.preventDefault();
    leave();
  });

  const setWardrobeVisible = visible => {
    dialog.querySelectorAll('.wardrobe-characters, .runner-weather-control, .runner-speed-control').forEach(el => {
      el.hidden = !visible;
    });
    play.hidden = !visible;
  };

  play.onclick = async () => {
    if (!dialog.open) return;
    setWardrobeVisible(false);
    if (await onBeforeStart?.() === false) {
      setWardrobeVisible(true);
      play.focus({ preventScroll: true });
      return;
    }
    setWardrobeVisible(true);
    dialog.close();
    // Audio decoding must never delay the camera or leave a pending start.
    Promise.resolve().then(onPlayTransition).catch(error => console.warn('[Runner Audio]', error));
    onStart();
  };

  return {
    show(result = null) {
      showRunnerResult(result);
      syncSelection();
      dialog.show();
      play.focus({ preventScroll: true });
      if (!result) window.dispatchEvent(new CustomEvent('runner-wardrobe-show'));
    }
  };
}
