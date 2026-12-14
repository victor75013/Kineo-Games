// Each row of the ready sheets is a separate gesture. Durations are in seconds.
const wave = [
  [.36, 0], [.47, 1], [.59, 2], [.76, 3], [.94, 2], [1.12, 3],
  [1.30, 2], [1.48, 3], [1.66, 2], [1.84, 3], [1.98, 2], [2.10, 1]
];
const stretch = [
  [.14, 4], [.32, 5], [.49, 6], [1.98, 7], [2.13, 6], [2.27, 5], [2.42, 4]
];
// Carry the weight onto the right foot throughout the pivot. No neutral
// back-facing hold between the invitation and the first running step.
export const PROFILE = 16;
export const PIVOT = 17;
export const PUSH_OFF = 18;
const invitation = [
  [.225, 0], [.31, 8], [.405, 9], [.505, 10], [.59, 9], [.69, 10],
  [.76, 8], [.83, PROFILE], [.91, 13], [1.01, PIVOT], [Infinity, PUSH_OFF]
];

function sample(sequence, time, side = 1) {
  const key = sequence.find(([end]) => time < end);
  return key ? { frame: key[1], side } : { frame: 0, side: 1 };
}

export function greetingPose(seconds) {
  const t = Math.max(0, seconds) % 10;
  if (t < 3) return sample(wave, t);
  if (t < 6) return sample(stretch, t - 3);
  return sample(stretch, t - 6, -1);
}

export function departurePose(seconds, elapsed) {
  if (elapsed < .21) {
    // Unwind the active gesture before turning, even halfway through a hold.
    const { frame, side } = greetingPose(seconds);
    const step = Math.floor(elapsed / .055);
    const next = frame >= 4 ? Math.max(4, frame - step) : Math.max(0, frame - step);
    return { frame: next, side };
  }
  return sample(invitation, elapsed);
}
