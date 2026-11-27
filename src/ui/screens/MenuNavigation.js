const directions = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0]
};

const menuControls = 'button, a[href], input[type="radio"]';
const radioControl = 'input[type="radio"]';

function isVisible(element) {
  return element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible'
    && !element.closest('[hidden], [inert]');
}

function centerOf(control) {
  const visual = control.matches(radioControl) ? control.closest('label') ?? control : control;
  const { left, top, width, height } = visual.getBoundingClientRect();
  return [left + width / 2, top + height / 2];
}

function findNeighbor(controls, current, [horizontal, vertical]) {
  const [x, y] = centerOf(current);
  let best;
  let bestDistance = Infinity;
  for (const control of controls) {
    if (control === current) continue;
    const [nextX, nextY] = centerOf(control);
    const dx = nextX - x;
    const dy = nextY - y;
    const forward = dx * horizontal + dy * vertical;
    const across = Math.abs(dy * horizontal + dx * vertical);
    if (forward <= 2 || across > forward * 2) continue;
    const distance = forward + across * 2;
    if (distance < bestDistance) {
      best = control;
      bestDistance = distance;
    }
  }
  return best;
}

export function setupMenuNavigation() {
  const screens = ['overlay', 'coaching-entry', 'home-screen'].map(id => document.getElementById(id));

  document.addEventListener('keydown', event => {
    const direction = directions[event.key];
    if (event.defaultPrevented || (!direction && event.key !== 'Enter')
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const current = document.activeElement;
    const menu = current?.closest('dialog[open]') ?? document.querySelector('dialog[open]')
      ?? screens.find(isVisible);
    if (!menu || current?.closest('textarea, select, [contenteditable], input:not([type="radio"])')) return;

    if (event.key === 'Enter') {
      if (current?.matches(radioControl) && menu.contains(current)) {
        event.preventDefault();
        current.click();
      }
      return;
    }

    // Up and Down can still scroll the credits while their text pane has focus.
    if (direction[1] && current?.matches('.credits-viewport')) return;

    const controls = Array.from(menu.querySelectorAll(menuControls))
      .filter(control => !control.matches(':disabled, [aria-disabled="true"]') && isVisible(control));
    if (!controls.length) return;

    event.preventDefault();
    const next = controls.includes(current)
      ? findNeighbor(controls, current, direction)
      : controls.find(control => control.matches('[data-menu-initial], input:checked')) ?? controls[0];
    next?.focus();
  });
}
