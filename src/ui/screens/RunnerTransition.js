// The menu and the live runner scene overlap until the camera reaches the track.
export async function enterRunner(home, prepare, enter) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    prepare();
    return;
  }

  const animations = [];
  function animate(element, frames, duration, delay = 0, easing = 'cubic-bezier(.4,0,.2,1)') {
    const animation = element.animate(frames, {
      duration, delay, easing, fill: 'both'
    });
    animations.push(animation);
    return animation.finished;
  }

  home.inert = true;
  try {
    prepare(true);
    await new Promise(resolve => requestAnimationFrame(resolve));
    const stacked = matchMedia('(max-width: 48rem)').matches;
    const fullscreen = document.getElementById('fullscreen-btn');
    home.classList.add('runner-departure');

    // Independent translate preserves the selected button's press transform.
    function withdraw(selector, delay, distance, duration = 500) {
      return animate(home.querySelector(selector), {
        translate: ['0 0', stacked ? `0 ${distance}px` : `-${distance}px 0`],
        opacity: [1, 0]
      }, duration, delay);
    }

    withdraw('.home-header', 0, 20, 350);
    withdraw('.home-actions--help', 35, 38);
    withdraw('#home-scores-btn', 100, 46);
    withdraw('.home-title', 120, 32, 580);
    withdraw('#home-games-label', 150, 32);
    withdraw('#coaching-btn', 185, 46);
    const selection = withdraw('#runner-btn', 285, 38, 510);
    animate(fullscreen, { opacity: [1, 0] }, 350);

    animate(home.querySelector('.home-arena'), {
      translate: ['0 0', stacked ? '0 -9%' : '12% 0'],
      scale: [1, 1.06],
      opacity: [1, 0]
    }, 840, 100);
    // Keep pushing toward the arch without stopping as the crossfade begins.
    animate(home, { transform: ['scale(1)', 'scale(1.22)'] }, 1500, 0, 'ease-in');
    const dissolve = animate(home, { opacity: [1, 0] }, 700, 800);

    await selection;
    const camera = enter();
    await dissolve;
    home.hidden = true;
    await Promise.all([camera, animate(fullscreen, { opacity: [0, 1] }, 420, 120)]);
  } finally {
    for (const animation of animations) animation.cancel();
    home.classList.remove('runner-departure');
    home.inert = false;
  }
}
