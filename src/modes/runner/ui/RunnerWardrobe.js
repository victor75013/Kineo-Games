import { getRunnerCharacter, RUNNER_CHARACTERS, saveRunnerCharacter } from '../theme/wardrobe.js';

export function createRunnerWardrobe({ onChange, onWeatherChange, onStart, onBack }) {
  const dialog = document.getElementById('runner-wardrobe');
  const entry = document.getElementById('runner-entry-actions');
  const panel = document.getElementById('runner-appearance-panel');
  const playButton = document.getElementById('runner-play');
  const appearanceButton = document.getElementById('runner-appearance');
  const homeButton = document.getElementById('runner-entry-home');
  const backButton = document.getElementById('runner-wardrobe-back');
  const weatherBack = document.getElementById('runner-weather-back');
  const weatherControl = entry.querySelector('.runner-weather-control');
  let restartAfterDefeat = null;
  weatherControl.addEventListener('change', event => onWeatherChange(event.target.value));
  const picker = panel.querySelector('.wardrobe-portraits');
  const portraits = RUNNER_CHARACTERS.map(({ name }, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'home-action';
    const portrait = document.createElement('span');
    portrait.className = 'wardrobe-portrait';
    portrait.setAttribute('aria-hidden', 'true');
    portrait.style.backgroundPositionX = `${index * 100 / 3}%`;
    button.append(portrait, name);
    button.onclick = () => {
      saveRunnerCharacter(index);
      syncSelection();
      onChange();
    };
    picker.append(button);
    return button;
  });

  function syncSelection() {
    const character = getRunnerCharacter();
    portraits.forEach((button, index) =>
      button.setAttribute('aria-pressed', String(index === character)));
  }

  function setAppearance(visible) {
    entry.hidden = visible;
    panel.hidden = !visible;
    dialog.toggleAttribute('data-appearance', visible);
  }

  appearanceButton.onclick = () => {
    syncSelection();
    setAppearance(true);
    panel.querySelector('button').focus();
  };

  function returnToEntry() {
    if (restartAfterDefeat) {
      closeDefeatSettings();
      return;
    }
    setAppearance(false);
    appearanceButton.focus();
  }

  backButton.onclick = returnToEntry;
  function startRun() {
    if (restartAfterDefeat) {
      const restart = restartAfterDefeat;
      closeDefeatSettings();
      restart();
      return;
    }
    dialog.close();
    onStart();
  }

  document.getElementById('runner-wardrobe-confirm').onclick = startRun;
  playButton.onclick = startRun;

  function returnHome() {
    dialog.close();
    onBack();
  }

  homeButton.onclick = returnHome;

  function closeDefeatSettings() {
    dialog.close();
    restartAfterDefeat = null;
    dialog.removeAttribute('data-weather-only');
    weatherBack.hidden = true;
  }

  weatherBack.onclick = closeDefeatSettings;

  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    if (restartAfterDefeat) {
      closeDefeatSettings();
    } else if (!panel.hidden) {
      returnToEntry();
    } else {
      returnHome();
    }
  });

  return {
    showAfterDefeat(setting, onRestart) {
      restartAfterDefeat = onRestart;
      const appearance = setting === 'appearance';
      setAppearance(appearance);
      if (appearance) syncSelection();
      dialog.toggleAttribute('data-weather-only', !appearance);
      weatherBack.hidden = appearance;
      dialog.showModal();
      const selected = appearance ? picker.querySelector('[aria-pressed="true"]') : weatherControl.querySelector('input:checked');
      selected?.focus({ preventScroll: true });
    },
    show() {
      setAppearance(false);
      dialog.show();
      entry.focus({ preventScroll: true });
      // Play menu music when wardrobe opens (if not already playing)
      // We'll dispatch a custom event that the runner mode can listen to
      window.dispatchEvent(new CustomEvent('runner-wardrobe-show'));
    }
  };
}
