import { getRunnerOutfit, RUNNER_WARDROBE, RUNNER_WARDROBE_LABELS, saveRunnerOutfit } from '../theme/wardrobe.js';

export function createRunnerWardrobe({ onChange, onStart, onBack }) {
  const dialog = document.getElementById('runner-wardrobe');
  const entry = document.getElementById('runner-entry-actions');
  const panel = document.getElementById('runner-appearance-panel');
  const playButton = document.getElementById('runner-play');
  const appearanceButton = document.getElementById('runner-appearance');
  const backButton = document.getElementById('runner-wardrobe-back');
  const controls = panel.querySelector('.wardrobe-colors');
  const outputs = {};
  const characterField = document.createElement('fieldset');
  characterField.className = 'wardrobe-characters';
  const characterLabel = document.createElement('legend');
  characterLabel.textContent = 'Personnage';
  const picker = document.createElement('div');
  picker.className = 'wardrobe-portraits';
  const portraits = RUNNER_WARDROBE.character.map(({ name }, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    const portrait = document.createElement('span');
    portrait.className = 'wardrobe-portrait';
    portrait.setAttribute('aria-hidden', 'true');
    portrait.style.backgroundPositionX = `${index * 100 / 3}%`;
    button.append(portrait, name);
    button.onclick = () => {
      saveRunnerOutfit({ character: index });
      displayOutfit();
      onChange();
    };
    picker.append(button);
    return button;
  });
  characterField.append(characterLabel, picker);
  controls.append(characterField);

  function displayOutfit() {
    const outfit = getRunnerOutfit();
    const avatar = RUNNER_WARDROBE.character[outfit.character];
    portraits.forEach((button, index) =>
      button.setAttribute('aria-pressed', String(index === outfit.character)));
    for (const [item, output] of Object.entries(outputs)) {
      const { name, color } = RUNNER_WARDROBE[item][outfit[item]];
      const sample = color ?? avatar[item];
      output.textContent = name;
      output.toggleAttribute('data-swatch', sample !== undefined);
      if (sample !== undefined) output.style.setProperty('--swatch', '#' + sample.toString(16).padStart(6, '0'));
    }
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
        const count = RUNNER_WARDROBE[item].length;
        const next = (outfit[item] + step + count) % count;
        saveRunnerOutfit({ [item]: next });
        displayOutfit();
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
  }

  appearanceButton.onclick = () => {
    displayOutfit();
    setAppearance(true);
    panel.querySelector('button').focus();
  };

  function returnToEntry() {
    setAppearance(false);
    appearanceButton.focus();
  }

  backButton.onclick = returnToEntry;
  function startRun() {
    dialog.close();
    onStart();
  }

  document.getElementById('runner-wardrobe-confirm').onclick = startRun;
  playButton.onclick = startRun;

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
