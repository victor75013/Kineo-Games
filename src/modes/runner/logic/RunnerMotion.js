import { RUNNER_CONFIG } from '../config/config.js';

// Alternate the support leg every four beats. Negative keys mirror a drawing
// where the painted sheet repeats the same support instead of changing feet.
const strides = [
  [0, 1, 2, 3, -1, -2, -3, -4],
  [0, 1, 2, 3, -1, -2, -3, -4],
  [0, 1, 2, 3, -1, -2, -3, -4],
  [0, 1, 2, 3, 4, 5, 6, 7]
];

// Register by hips and contact line (shoe, then palm), in source pixels.
const centers = [
  [166,163,162,162,160,160,160,160,169,157,144,139,145,151,154,157],
  [170,170,170,170,170,170,170,170,170,155,146,143,147,153,161,161],
  [164,163,164,164,165,165,165,165,164,155,149,143,144,155,155,156],
  [161,162,163,164,167,168,169,170,164,149,145,143,143,149,155,157]
];
const contacts = [
  [305,305,307,309,309,310,310,310,313,314,315,315,310,308,298,311],
  [305,305,310,310,307,310,304,312,310,315,312,312,307,305,301,311],
  [307,308,307,308,307,305,305,304,306,303,302,309,305,297,297,313],
  [303,302,309,309,308,307,306,307,309,309,309,310,310,305,292,301]
];

export function motionCell(index, beat, sliding) {
  const key = sliding ? beat + 8 : strides[index][beat];
  const frame = key < 0 ? -key - 1 : key;
  // Keep the full 300px texture window inside the atlas at the outer edges.
  const x = Math.max(150, Math.min(1104, (frame % 4) * 313 + centers[index][frame]));
  const y = Math.floor(frame / 4) * 313 + contacts[index][frame];
  return { x, y, mirror: key < 0, frame };
}

export function slideBeat(progress) {
  // Drop, transfer weight to the hand, glide, tuck and spring up.
  return [.08, .16, .245, .49, .72, .82, .91, Infinity].findIndex(end => progress < end);
}

// The right foot supports the first step after both the pivot and a jump.
export const BEAT_SECONDS = .0725;
export const FIRST_BEAT = 5;

export function jumpBeat(vy) {
  const speed = vy / RUNNER_CONFIG.jumpVelocity;
  return speed > .72 ? 0 : speed > .28 ? 1 : speed > -.43 ? 2 : 3;
}

// Free fall to the river surface, then exponential drag under water.
export function riverFall(seconds, y, side) {
  const gravity = RUNNER_CONFIG.gravity;
  const entry = Math.sqrt(2 * Math.max(0, y + .52) / gravity);
  const air = Math.min(seconds, entry);
  const drag = -Math.expm1(-(seconds - air));
  const reach = 1 - Math.exp(-5 * seconds);
  return {
    y: y - gravity * air * (.5 * air + drag),
    dz: -1.15 * reach,
    lean: side * .24 * Math.sin(7 * seconds) * reach,
    frame: seconds < .08 ? 0 : seconds < .17 ? 1 : seconds < .29 ? 2 : 3
  };
}
