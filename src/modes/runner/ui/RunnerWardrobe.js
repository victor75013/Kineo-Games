import { getRunnerOutfit, RUNNER_WARDROBE, saveRunnerOutfit } from '../theme/wardrobe.js';
import { RUNNER_THEME } from '../theme/theme.js';

export function createRunnerWardrobe({ onChange, onAppearance, onStart, onBack }) {
  const dialog = document.getElementById('runner-wardrobe');
  const entry = document.getElementById('runner-entry-actions');
  const panel = document.getElementById('runner-appearance-panel');
  const playButton = document.getElementById('runner-play');
  const appearanceButton = document.getElementById('runner-appearance');
  const backButton = document.getElementById('runner-wardrobe-back');
  const outputs = {
    shirt: document.getElementById('runner-shirt'),
    pants: document.getElementById('runner-pants')
  };
  const originalColors = { shirt: RUNNER_THEME.player.body, pants: RUNNER_THEME.player.pants };

  function displayColor(item, index) {
    const { name, color } = RUNNER_WARDROBE[item][index];
    outputs[item].textContent = name;
    outputs[item].style.setProperty('--swatch', '#' + (color ?? originalColors[item]).toString(16).padStart(6, '0'));
  }

  for (const button of panel.querySelectorAll('[data-garment]')) {
    const { garment, step } = button.dataset;
    button.onclick = () => {
      const outfit = getRunnerOutfit();
      const count = RUNNER_WARDROBE[garment].length;
      const next = (outfit[garment] + Number(step) + count) % count;
      saveRunnerOutfit({ ...outfit, [garment]: next });
      displayColor(garment, next);
      onChange();
    };
  }

  function setAppearance(visible) {
    entry.hidden = visible;
    panel.hidden = !visible;
    dialog.toggleAttribute('data-appearance', visible);
    onAppearance(visible);
  }

  appearanceButton.onclick = () => {
    for (const [item, value] of Object.entries(getRunnerOutfit())) displayColor(item, value);
    setAppearance(true);
    panel.querySelector('button').focus();
  };

  function returnToEntry() {
    setAppearance(false);
    appearanceButton.focus();
  }

  backButton.onclick = returnToEntry;
  playButton.onclick = () => {
    dialog.close();
    onStart();
  };

  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (!panel.hidden) {
      returnToEntry();
    } else {
      dialog.close();
      onBack();
    }
  });

  return {
    show() {
      setAppearance(false);
      dialog.showModal();
    }
  };
}
