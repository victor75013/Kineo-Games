import { getRunnerOutfit, RUNNER_WARDROBE, RUNNER_WARDROBE_LABELS, saveRunnerOutfit } from '../theme/wardrobe.js';
import { RUNNER_THEME } from '../theme/theme.js';

const profileCount = RUNNER_WARDROBE.profile.length;
const characters = RUNNER_WARDROBE.character.flatMap(({ name }, character) =>
  RUNNER_WARDROBE.profile.map((_, profile) => ({ name: `${name} ${profile + 1}`, character, profile }))
);

export function createRunnerWardrobe({ onChange, onAppearance, onStart, onConfirm, onBack }) {
  const dialog = document.getElementById('runner-wardrobe');
  const entry = document.getElementById('runner-entry-actions');
  const panel = document.getElementById('runner-appearance-panel');
  const playButton = document.getElementById('runner-play');
  const appearanceButton = document.getElementById('runner-appearance');
  const backButton = document.getElementById('runner-wardrobe-back');
  const controls = panel.querySelector('.wardrobe-colors');
  const outputs = {};
  const originalColors = { shirt: RUNNER_THEME.player.body, pants: RUNNER_THEME.player.pants };

  function displayOption(item, index) {
    const { name, color, swatch } = optionsFor(item)[index];
    const output = outputs[item];
    const sample = color ?? swatch ?? originalColors[item];
    output.textContent = name;
    output.toggleAttribute('data-swatch', sample !== undefined);
    if (sample !== undefined) output.style.setProperty('--swatch', '#' + sample.toString(16).padStart(6, '0'));
  }

  function optionsFor(item) {
    return item === 'character' ? characters : RUNNER_WARDROBE[item];
  }

  function selectedIndex(item, outfit) {
    return item === 'character' ? outfit.character * profileCount + outfit.profile : outfit[item];
  }

  for (const [item, label] of Object.entries(RUNNER_WARDROBE_LABELS)) {
    const field = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = label;
    const cycle = document.createElement('div');
    cycle.className = 'wardrobe-cycle';
    const output = document.createElement('output');
    output.setAttribute('aria-live', 'polite');
    outputs[item] = output;

    function arrow(step, symbol, direction) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = symbol;
      button.setAttribute('aria-label', `${label}, choix ${direction}`);
      button.onclick = () => {
        const outfit = getRunnerOutfit();
        const options = optionsFor(item);
        const next = (selectedIndex(item, outfit) + step + options.length) % options.length;
        if (item === 'character') {
          const { character, profile } = options[next];
          saveRunnerOutfit({ ...outfit, character, profile });
        } else {
          saveRunnerOutfit({ ...outfit, [item]: next });
        }
        displayOption(item, next);
        onChange();
      };
      return button;
    }

    cycle.append(arrow(-1, '‹', 'précédent'), output, arrow(1, '›', 'suivant'));
    field.append(legend, cycle);
    controls.append(field);
  }

  function setAppearance(visible) {
    entry.hidden = visible;
    panel.hidden = !visible;
    dialog.toggleAttribute('data-appearance', visible);
    onAppearance(visible);
  }

  appearanceButton.onclick = () => {
    const outfit = getRunnerOutfit();
    for (const item of Object.keys(outputs)) displayOption(item, selectedIndex(item, outfit));
    setAppearance(true);
    panel.querySelector('button').focus();
  };

  function returnToEntry() {
    setAppearance(false);
    appearanceButton.focus();
  }

  backButton.onclick = returnToEntry;
  document.getElementById('runner-wardrobe-confirm').onclick = () => {
    dialog.close();
    onConfirm();
  };
  playButton.onclick = () => {
    dialog.close();
    onStart();
  };

  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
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
      dialog.show();
      playButton.focus();
      // Play menu music when wardrobe opens (if not already playing)
      // We'll dispatch a custom event that the runner mode can listen to
      window.dispatchEvent(new CustomEvent('runner-wardrobe-show'));
    }
  };
}
