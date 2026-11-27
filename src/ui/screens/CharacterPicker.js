import { getRunnerCharacter, RUNNER_CHARACTERS, saveRunnerCharacter } from '../../modes/runner/theme/wardrobe.js';

export function createCharacterPicker(container, onChange) {
  const portraits = RUNNER_CHARACTERS.map(({ name }, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'home-action';
    const portrait = document.createElement('span');
    portrait.className = 'wardrobe-portrait';
    portrait.setAttribute('aria-hidden', 'true');
    portrait.style.backgroundPositionX = `${index * 100 / (RUNNER_CHARACTERS.length - 1)}%`;
    button.append(portrait, name);
    button.onclick = () => {
      saveRunnerCharacter(index);
      syncSelection();
      onChange();
    };
    container.append(button);
    return button;
  });

  function syncSelection() {
    const selected = getRunnerCharacter();
    portraits.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === selected));
    });
  }

  return { syncSelection };
}
