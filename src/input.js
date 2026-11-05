export function registerInput({ onStart, onLeft, onRight, onJump, onSlide, isPlaying }) {
  addEventListener('keydown', event => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!isPlaying()) {
      if (event.key === 'Enter' || event.key === ' ') onStart();
      return;
    }
    if (event.repeat) return;
    if (event.key === 'ArrowLeft') onLeft();
    if (event.key === 'ArrowRight') onRight();
    if (event.key === 'ArrowUp') onJump();
    if (event.key === 'ArrowDown') onSlide();
  });
}
