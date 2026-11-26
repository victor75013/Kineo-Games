export function setupCreditsScreen(dialog, openButton) {
  const viewport = dialog.querySelector('.credits-viewport');
  const scrollButton = dialog.querySelector('#credits-scroll-btn');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let previousTime = null;
  let remainder = 0;
  let fast = false;

  function atEnd() {
    return viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop <= 1;
  }

  function stop(label = 'Défiler') {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = null;
    remainder = 0;
    scrollButton.textContent = label;
  }

  function tick(now) {
    if (atEnd()) {
      stop('Revoir');
      return;
    }
    const seconds = Math.min(50, now - (previousTime ?? now)) / 1000;
    const distance = seconds * (fast ? 220 : 34) + remainder;
    const pixels = Math.floor(distance);
    viewport.scrollTop += pixels;
    remainder = distance - pixels;
    previousTime = now;
    frame = requestAnimationFrame(tick);
  }

  function play() {
    if (atEnd()) viewport.scrollTop = 0;
    scrollButton.textContent = 'Suspendre';
    frame = requestAnimationFrame(tick);
  }

  openButton.onclick = () => {
    dialog.showModal();
    viewport.focus({ preventScroll: true });
    viewport.scrollTop = 0;
    if (!reducedMotion.matches) play();
  };
  scrollButton.onclick = () => {
    if (frame) stop();
    else play();
    viewport.focus({ preventScroll: true });
  };
  dialog.addEventListener('close', () => {
    fast = false;
    stop();
  });
  dialog.addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.target.closest('button, a')) return;
    event.preventDefault();
    if (event.repeat) return;
    fast = true;
    if (!frame && !atEnd()) play();
  });
  window.addEventListener('keyup', event => {
    if (event.code === 'Space') fast = false;
  });
  window.addEventListener('blur', () => { fast = false; });
}
