// A ginger cat that wanders across the dojo floor, lies down for a while and
// sets off again. It lives on top of an element whose background is the dojo
// image (1672 × 941, drawn with `cover`), and follows that image whatever the
// size of the element.

const image = { width: 1672, height: 941 };
const floorY = 728;            // where the cat's paws touch, in image pixels
const catHeight = 72;          // in image pixels
const speed = 85;              // image pixels per second

const svg = `
<svg viewBox="0 0 100 60" aria-hidden="true" focusable="false">
  <ellipse class="dojo-cat-shadow" cx="48" cy="58.4" rx="30" ry="2.2"/>
  <g class="dojo-cat-leg dojo-cat-far dojo-cat-a"><rect x="27" y="34" width="6" height="24" rx="3"/></g>
  <g class="dojo-cat-leg dojo-cat-far dojo-cat-b"><rect x="63" y="34" width="6" height="24" rx="3"/></g>
  <g class="dojo-cat-upper">
    <path class="dojo-cat-tail" d="M23 31 C 12 28, 6 16, 11 5" />
    <ellipse class="dojo-cat-body" cx="46" cy="32" rx="26" ry="12"/>
    <path class="dojo-cat-belly" d="M30 39 Q 46 46 63 39 Q 46 43 30 39Z"/>
    <path class="dojo-cat-stripe" d="M36 21 q 2 5 0 9 M44 20 q 2 5 0 10 M52 20 q 2 5 0 9"/>
    <g class="dojo-cat-head">
      <path class="dojo-cat-ear" d="M68 16 L70 3 L78 12Z M80 11 L86 2 L88 15Z"/>
      <path class="dojo-cat-ear-in" d="M70 13 L71 6 L75 11Z M82 11 L85.5 5.5 L86.5 13Z"/>
      <circle class="dojo-cat-skull" cx="77" cy="21" r="11.5"/>
      <ellipse class="dojo-cat-muzzle" cx="85" cy="26" rx="5.5" ry="4"/>
      <path class="dojo-cat-nose" d="M88.6 23.2 L91 23.4 L89.6 25.2Z"/>
      <ellipse class="dojo-cat-eye" cx="82.5" cy="19.5" rx="1.8" ry="2.3"/>
      <circle class="dojo-cat-glint" cx="83.1" cy="18.7" r=".6"/>
      <path class="dojo-cat-whisker" d="M86 26 L97 24 M86 27.5 L97 28.5"/>
    </g>
  </g>
  <g class="dojo-cat-leg dojo-cat-near dojo-cat-b"><rect x="31" y="34" width="6.5" height="24" rx="3.2"/></g>
  <g class="dojo-cat-leg dojo-cat-near dojo-cat-a"><rect x="67" y="34" width="6.5" height="24" rx="3.2"/></g>
</svg>`;

// `range` is the stretch of floor the cat may walk on, in image pixels: by
// default from the gym ball to the bamboo.
export function createDojoCat(container, { focus = [.5, .5], range = [420, 1440] } = {}) {
  const cat = document.createElement('div');
  cat.className = 'dojo-cat is-resting';
  cat.innerHTML = svg;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const random = (min, max) => min + Math.random() * (max - min);

  let x = random(range[0], range[1]);
  let target = x;
  let facing = Math.random() < .5 ? 1 : -1;
  let restUntil = 0;
  let frame = 0;
  let last;
  let visible = false;

  function place() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    const scale = Math.max(width / image.width, height / image.height);
    const left = (width - image.width * scale) * focus[0];
    const top = (height - image.height * scale) * focus[1];
    const size = catHeight * scale;
    cat.style.height = `${size}px`;
    cat.style.transform = `translate(${left + x * scale - size * 5 / 6}px, ${top + floorY * scale - size}px) scaleX(${facing})`;
  }

  function step(now) {
    frame = 0;
    const elapsed = last === undefined ? 0 : Math.min(now - last, 100) / 1000;
    last = now;
    if (reducedMotion.matches) {
      cat.classList.add('is-resting');
      cat.classList.remove('is-walking');
    } else if (cat.classList.contains('is-walking')) {
      const move = speed * elapsed;
      if (Math.abs(target - x) <= move) {
        x = target;
        restUntil = now + random(2500, 7000);
        cat.classList.replace('is-walking', 'is-resting');
      } else x += Math.sign(target - x) * move;
    } else if (now >= restUntil) {
      const gap = Math.min(220, (range[1] - range[0]) * .35);
      do target = random(range[0], range[1]); while (Math.abs(target - x) < gap);
      facing = Math.sign(target - x);
      cat.classList.replace('is-resting', 'is-walking');
    }
    place();
    if (visible) frame = requestAnimationFrame(step);
  }

  // Only animate while the dojo is on screen.
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !frame) {
      last = undefined;
      frame = requestAnimationFrame(step);
    }
  });
  observer.observe(container);
  container.prepend(cat);
  place();

  return {
    element: cat,
    // Put the cat back after the container's children were replaced.
    attach() {
      if (!cat.isConnected) container.prepend(cat);
      place();
    }
  };
}
