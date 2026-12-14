// Local coordinates on the approach side of the arch, beyond its stone feet.
export const crossingZ = 3.25;
export const crossingRadius = 1.15;

export function crossingBlocked(segments, length, min, max) {
  const center = (min + max) / 2;
  return segments.some(segment => {
    const delta = segment.position.z + crossingZ - center;
    return Math.abs(delta - length * Math.round(delta / length)) <= (max - min) / 2 + crossingRadius;
  });
}

// Let the animal wait on either bank. Ease only the ends, keeping a steady
// pace through the lanes and a stable location during pauses.
export function crossingProgress(value) {
  const t = Math.max(0, Math.min(1, value));
  if (t < .1) return t*t/.18;
  if (t > .9) return 1 - (1-t)**2/.18;
  return (t-.05)/.9;
}

// Both ends of the pass are behind the chase camera. The wolf never has
// to cross the player's lane to switch sides between appearances.
export function wolfPass(seconds) {
  const phase = seconds % 13;
  if (phase >= 9) return null;
  const t = Math.min(1, phase / 3, (9 - phase) / 3);
  const ease = t*t*(3-2*t);
  return {
    side: Math.floor(seconds/13)%2 ? -1 : 1,
    z: 8 - 10.1*ease - .56*ease*Math.sin(phase*1.35)
  };
}

export function wolfLeap(distance, height, reach) {
  const t = Math.min(1, Math.abs(distance)/reach);
  return height * (1-t*t);
}
