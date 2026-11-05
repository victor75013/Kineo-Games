export function registerCoachingInput(coaching) {
  addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.repeat) return;
    event.preventDefault();
    if (coaching.isPlaying()) coaching.press();
  });

  addEventListener('keyup', event => {
    if (event.code !== 'Space') return;
    event.preventDefault();
    coaching.release();
  });
}
