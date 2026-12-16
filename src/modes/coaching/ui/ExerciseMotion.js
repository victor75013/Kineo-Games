// Durations describe the demonstration playback, in milliseconds.
export const exerciseMotion = {
  quadriceps:   { focus: 'quads', timing: [650, 1250, 650] },
  straightLeg:  { focus: 'quads', timing: [1250, 500, 1400] },
  hamstringIso: { focus: 'hamstrings', timing: [750, 1250, 750] },
  heelPress:    { focus: 'hamstrings', timing: [720, 1150, 720] },
  kneeExtension: { focus: 'quads', timing: [1250, 525, 1400] },
  miniSquat:    { focus: 'quads', timing: [1300, 380, 1250] },
  standingCurl: { focus: 'hamstrings', timing: [1100, 450, 1400] },
  bridge:       { focus: 'hips', timing: [1350, 600, 1500] },
  stepUp:       { focus: 'quads', timing: [1400, 470, 1550] },
  squat:        { focus: 'quads', timing: [1500, 475, 1350] },
  bandCurl:     { focus: 'hamstrings', timing: [1250, 430, 1450] },
  deadlift:     { focus: 'hamstrings', timing: [1450, 420, 1380] },
  singleSquat:  { focus: 'quads', timing: [1450, 480, 1450] },
  stepDown:     { focus: 'quads', timing: [1600, 450, 1330] },
  singleDeadlift: { focus: 'hamstrings', timing: [1550, 520, 1450] },
  eccentricCurl: { focus: 'hamstrings', timing: [1950, 500, 900] },
  landing:      { focus: 'quads', timing: [950, 850, 0] },
  lunge:        { focus: 'quads', timing: [1500, 500, 1300] }
};

const clamp = value => Math.max(0, Math.min(1, value));
const mix = (from, to, p) => from.map((value, i) => value + (to[i] - value) * p);
const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const ease = p => p ** 3 * (p * (6 * p - 15) + 10);
const local = (p, start, end) => ease(clamp((p - start) / (end - start)));
const standing = new Set(['miniSquat', 'squat', 'singleSquat', 'deadlift', 'singleDeadlift']);
const kneeArc = new Set(['kneeExtension', 'standingCurl', 'bandCurl', 'eccentricCurl']);
const backLeg = pose => pose.farLeg ?? [3, 4].map(i => [pose.joints[i][0] - 5, pose.joints[i][1] + (i === 3 ? 1 : 0)]);

function arc(origin, fromAnchor, from, toAnchor, to, amount) {
  const start = angle(fromAnchor, from);
  const turn = angle(toAnchor, to) - start;
  const heading = start + Math.atan2(Math.sin(turn), Math.cos(turn)) * amount;
  const radius = distance(fromAnchor, from);
  return [origin[0] + Math.cos(heading) * radius, origin[1] + Math.sin(heading) * radius];
}

function plantedKnee(hip, foot, thigh, shin) {
  const reach = Math.min(thigh + shin, Math.max(Math.abs(thigh - shin) + .01, distance(hip, foot)));
  const heading = angle(hip, foot);
  const along = (thigh ** 2 - shin ** 2 + reach ** 2) / (2 * reach);
  const bend = Math.sqrt(Math.max(0, thigh ** 2 - along ** 2));
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  return [hip[0] + cos * along + sin * bend, hip[1] + sin * along - cos * bend];
}

export function sampleExercisePose(key, from, to, p) {
  const start = from.joints;
  const end = to.joints;
  const fromBack = backLeg(from);
  const toBack = backLeg(to);
  const body = key === 'stepUp' ? local(p, .10, 1) : p;
  const joints = start.map((joint, i) => mix(joint, end[i], body));
  let farLeg = fromBack.map((joint, i) => mix(joint, toBack[i], p));

  if (kneeArc.has(key)) {
    joints[4] = arc(joints[3], start[3], start[4], end[3], end[4], p);
    farLeg = fromBack;
  } else if (key === 'straightLeg') {
    joints[4] = arc(joints[2], start[2], start[4], end[2], end[4], p);
    joints[3] = mix(joints[2], joints[4], .52);
  } else if (key === 'bridge') {
    joints[2] = arc(joints[1], start[1], start[2], end[1], end[2], p);
    joints[3] = plantedKnee(joints[2], joints[4], distance(start[2], start[3]), distance(start[3], start[4]));
    farLeg = [[joints[3][0] - 5, joints[3][1] + 1], fromBack[1]];
  } else if (standing.has(key)) {
    joints[4] = start[4];
    joints[3] = plantedKnee(joints[2], joints[4], 23, 21);
    if (key === 'singleDeadlift') {
      farLeg = fromBack.map((joint, i) => arc(joints[2], start[2], joint, end[2], toBack[i], p));
    } else if (key !== 'singleSquat') {
      const backHip = [joints[2][0] - 5, joints[2][1]];
      farLeg = [plantedKnee(backHip, fromBack[1], 23, 21), fromBack[1]];
    }
    if (key === 'deadlift' || key === 'singleDeadlift') {
      joints[1] = arc(joints[2], start[2], start[1], end[2], end[1], p);
      joints[0] = arc(joints[1], start[1], start[0], end[1], end[0], p);
    }
  } else if (key === 'stepUp' || key === 'stepDown') {
    if (key === 'stepUp') {
      const lean = Math.sin(p * Math.PI) * 4;
      joints[0][0] += lean;
      joints[1][0] += lean;
    }
    joints[3] = plantedKnee(joints[2], joints[4], 23, 22);
    const swing = key === 'stepUp' ? local(p, .12, .94) : local(p, .13, 1);
    const freeFoot = mix(fromBack[1], toBack[1], swing);
    if (key === 'stepUp') freeFoot[1] -= Math.sin(swing * Math.PI) * 20;
    farLeg = [plantedKnee(joints[2], freeFoot, 23, 22), freeFoot];
  } else if (key === 'landing') {
    // Starts on the ground, jumps, then absorbs the landing.
    const contact = 0.45;
    const flight = Math.min(1, p / contact);
    const hop = Math.sin(flight * Math.PI) * 10;
    const cushion = local(p, contact, 1);
    start.forEach(([x, y], i) => { joints[i] = mix([x, y - hop], end[i], cushion); });
    joints[3] = plantedKnee(joints[2], joints[4], 23, 21);
    farLeg = [[joints[3][0] - 5, joints[3][1] + 1], [joints[4][0] - 5, joints[4][1]]];
  } else if (key === 'lunge') {
    // Big step forward with the working leg, then both knees bend while the
    // back foot stays in place and its heel lifts.
    const step = local(p, 0, .45);
    const travel = local(p, 0, .7);
    const sink = local(p, .3, 1);
    for (const i of [0, 1, 2]) joints[i] = [mix(start[i], end[i], travel)[0], mix(start[i], end[i], sink)[1]];
    const front = mix(start[4], end[4], step);
    front[1] -= Math.sin(step * Math.PI) * 7;
    joints[4] = front;
    joints[3] = plantedKnee(joints[2], front, 23, 21);
    const backFoot = mix(fromBack[1], toBack[1], sink);
    farLeg = [plantedKnee(joints[2], backFoot, 23, 21), backFoot];
  }

  if (key !== 'landing') {
    joints[5] = arc(joints[1], start[1], start[5], end[1], end[5], body);
    joints[6] = arc(joints[5], start[5], start[6], end[5], end[6], body);
  }

  return { joints, farLeg };
}

const demoLeadIn = 360;

export function demoDuration(timing) {
  return timing.reduce((total, duration) => total + duration, demoLeadIn);
}

export function sampleDemo(timing, elapsed) {
  const [approach, hold, release] = timing;
  const wait = demoLeadIn;
  const finishHold = wait + approach + hold;
  const returning = release > 0 && elapsed >= finishHold;
  const done = elapsed >= finishHold + release;
  const progress = returning
    ? 1 - local(elapsed, finishHold, finishHold + release)
    : local(elapsed, wait, wait + approach);
  return { progress, returning, done };
}
