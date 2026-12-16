// The coach who demonstrates every exercise: a vector illustration drawn in the
// 152-unit exercise space, seen in profile and facing +x when standing.
// Each limb is sampled from a muscle profile so the shapes stay organic, and a
// body chain is stroked before it is filled so joints show no seams.

const colors = {
  skin: '#c98b5f',
  hair: '#2b1f19',
  hairLight: '#4d3a2d',
  shirt: '#2c8c87',
  shirtAccent: '#f0e7d4',
  shorts: '#27303a',
  shortsAccent: '#e8774a',
  sock: '#f2eee6',
  shoe: '#e56a40',
  sole: '#f7f2e8',
  lace: '#fff6ea',
  weight: '#2f363c',
  strap: '#22303a',
  strapTrim: '#3fd08f',
  pod: '#f2f6f4',
  podFace: '#d3dedb',
  outline: 'rgba(44, 26, 20, .62)'
};

const thigh = [[0, 6.1, 6.4], [.25, 5.7, 5.8], [.6, 4.7, 4.4], [1, 3.6, 3.4]];
const shin = [[0, 3.4, 3.3], [.22, 3.1, 4.3], [.5, 2.7, 3.4], [.85, 2.0, 2.1], [1, 1.9, 1.9]];
const upperArm = [[0, 3.5, 3.5], [.3, 3.2, 3.0], [.55, 2.9, 2.7], [1, 2.2, 2.1]];
const forearm = [[0, 2.2, 2.2], [.25, 2.6, 2.5], [.7, 2.0, 1.9], [1, 1.55, 1.5]];
// From the shoulder (t = 0) down to the hip; the back side carries the glutes.
const torso = [[0, 4.4, 5.0], [.15, 6.1, 5.6], [.32, 6.0, 5.3], [.55, 4.8, 4.8], [.75, 5.0, 5.5],
  [.92, 5.7, 6.9], [1, 5.6, 6.8]];
const neck = [[0, 2.5, 2.6], [1, 2.3, 2.4]];

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const plus = (a, b) => [a[0] + b[0], a[1] + b[1]];
const times = (a, k) => [a[0] * k, a[1] * k];
const size = a => Math.hypot(a[0], a[1]) || 1;
const unit = a => times(a, 1 / size(a));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const smooth = (edge0, edge1, x) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};
// The front of a segment that points down the body.
const frontOf = direction => [direction[1], -direction[0]];

function sample(table, t) {
  if (t <= table[0][0]) return table[0].slice(1);
  for (let i = 1; i < table.length; i++) {
    const [t1, f1, b1] = table[i];
    if (t <= t1) {
      const [t0, f0, b0] = table[i - 1];
      const k = smooth(0, 1, (t - t0) / (t1 - t0));
      return [f0 + (f1 - f0) * k, b0 + (b1 - b0) * k];
    }
  }
  return table[table.length - 1].slice(1);
}

// Outline of a limb between p0 and p1, as a closed list of points.
// A cap of true is a round end, a number flattens it (a curved hem), false cuts it.
function limb(p0, p1, table, { from = 0, to = 1, grow = 0, flare = 0, startCap = true, endCap = true } = {}) {
  const axis = sub(p1, p0);
  const length = size(axis);
  const along = times(axis, 1 / length);
  const front = frontOf(along);
  const steps = 16;
  const fronts = [];
  const backs = [];
  const widths = [];
  for (let i = 0; i <= steps; i++) {
    const t = from + (to - from) * i / steps;
    const [f, b] = sample(table, t).map(value => value + grow + flare * i / steps);
    const center = plus(p0, times(along, t * length));
    fronts.push(plus(center, times(front, f)));
    backs.push(plus(center, times(front, -b)));
    widths.push([center, f, b]);
  }
  const cap = ([center, f, b], start, depth) => {
    const middle = plus(center, times(front, (f - b) / 2));
    const radius = (f + b) / 2;
    return Array.from({ length: 9 }, (_, i) => {
      const angle = Math.PI * (i + 1) / 10;
      const across = start ? -Math.cos(angle) : Math.cos(angle);
      const reach = Math.sin(angle) * (start ? -1 : 1) * depth;
      return plus(middle, plus(times(front, across * radius), times(along, reach * radius)));
    });
  };
  const points = [...fronts];
  if (endCap) points.push(...cap(widths[steps], false, endCap === true ? 1 : endCap));
  points.push(...backs.reverse());
  if (startCap) points.push(...cap(widths[0], true, startCap === true ? 1 : startCap));
  return { points, front, from: p0, to: p1, table };
}

function trace(context, points) {
  context.beginPath();
  const n = points.length;
  const middle = i => mix(points[i % n], points[(i + 1) % n], .5);
  context.moveTo(...middle(0));
  for (let i = 1; i <= n; i++) context.quadraticCurveTo(...points[i % n], ...middle(i));
  context.closePath();
}

const light = unit([-.45, -.9]);

function shade(context, shape) {
  const { points, front } = shape;
  const lit = front[0] * -light[0] + front[1] * -light[1] > 0 ? 1 : -1;
  const xs = points.map(p => p[0]);
  const ys = points.map(p => p[1]);
  const center = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const reach = points.reduce((most, p) => Math.max(most, Math.abs((p[0] - center[0]) * front[0] + (p[1] - center[1]) * front[1])), 1);
  const a = plus(center, times(front, reach * lit));
  const b = plus(center, times(front, -reach * lit));
  const gradient = context.createLinearGradient(...a, ...b);
  gradient.addColorStop(0, 'rgba(255, 238, 214, .2)');
  gradient.addColorStop(.38, 'rgba(255, 238, 214, 0)');
  gradient.addColorStop(.7, 'rgba(48, 20, 12, .05)');
  gradient.addColorStop(1, 'rgba(48, 20, 12, .32)');
  context.save();
  trace(context, points);
  context.clip();
  context.fillStyle = gradient;
  context.fillRect(Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) - Math.min(...xs) + 2,
    Math.max(...ys) - Math.min(...ys) + 2);
  context.restore();
}

// Strokes every shape first, then fills them: one seamless silhouette.
function chain(context, shapes, fill, shaded = true) {
  context.lineJoin = 'round';
  context.lineWidth = .7;
  context.strokeStyle = colors.outline;
  for (const shape of shapes) {
    trace(context, shape.points);
    context.stroke();
  }
  context.fillStyle = fill;
  for (const shape of shapes) {
    trace(context, shape.points);
    context.fill();
  }
  if (shaded) for (const shape of shapes) shade(context, shape);
}

function line(context, points, width, color) {
  context.beginPath();
  context.moveTo(...points[0]);
  for (const point of points.slice(1)) context.lineTo(...point);
  context.lineCap = 'round';
  context.lineWidth = width;
  context.strokeStyle = color;
  context.stroke();
}

function ellipse(context, x, y, rx, ry, fill, rotation = 0) {
  context.beginPath();
  context.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  context.fillStyle = fill;
  context.fill();
}

// Surfaces the figure can stand or lie on, matching the 3D props.
export function exerciseSurfaces(pose) {
  const floorPose = pose.prop === 'mat' || pose.prop === 'band';
  const mat = pose.training || floorPose;
  return {
    floor: mat ? (floorPose ? 110.9 : 110.6) : 113,
    step: pose.prop === 'step' ? 87.85 : null
  };
}

const soleDepth = 3.6;
const stepLeft = 87.5;
const stepRight = 127.5;

function footFrame(knee, ankle, lift, surfaces) {
  const shinAxis = unit(sub(ankle, knee));
  let forward = frontOf(shinAxis);
  const sole = ankle[1] + soleDepth;
  const onStep = surfaces.step !== null && ankle[0] > stepLeft - 1 && ankle[0] < stepRight + 2 && Math.abs(sole - surfaces.step) < 3;
  const onFloor = Math.abs(sole - surfaces.floor) < 3.5;
  if ((onStep || onFloor) && shinAxis[1] > .4) forward = [Math.sign(forward[0]) || 1, 0];
  else if (lift) {
    // Toes pulled towards the shin.
    const back = times(shinAxis, -1);
    forward = unit(mix(forward, back, lift * .35));
  }
  let up = [-forward[1], forward[0]];
  const toKnee = sub(knee, ankle);
  if (up[0] * toKnee[0] + up[1] * toKnee[1] < 0) up = times(up, -1);
  return { forward, up };
}

const footPoints = [[-2.4, .8], [-2.9, -1.4], [-2.8, -3.2], [-1.5, -3.6], [5.6, -3.6], [7.2, -3.0], [7.3, -2.0],
  [6.2, -1.1], [3.2, .2], [1.2, 1.5]];

const toWorld = (origin, { forward, up }, [x, y]) => plus(origin, plus(times(forward, x), times(up, y)));

function headFrame(shoulder, hip, surfaces, floorPose) {
  const up = unit(sub(shoulder, hip));
  const forward = frontOf(times(up, -1));
  const center = plus(shoulder, plus(times(up, 11), times(forward, .8)));
  return { center, forward, up };
}

// Builds every shape once, so the lowest point can be measured before drawing.
function build(pose, surfaces) {
  const [, shoulder, hip, knee, ankle, elbow, hand] = pose.joints;
  const [farKnee, farAnkle] = pose.farLeg;
  const floorPose = pose.prop === 'mat' || pose.prop === 'band';
  const farHip = plus(hip, [-1, -.6]);
  const farShoulder = plus(shoulder, [-1.6, -.8]);
  const farElbow = floorPose ? plus(elbow, [-1.5, -1]) : plus(elbow, [-3, -1]);
  const farHand = floorPose ? plus(hand, [-1.5, -1]) : plus(hand, [-5, -2.5]);

  // A contracted thigh swells a little.
  const swell = 1 + .1 * (pose.effort ?? 0);
  const working = thigh.map(([t, f, b]) => [t, f * (t > .15 && t < .85 ? swell : 1), b * (t > .15 && t < .85 ? swell : 1)]);
  const leg = (hipPoint, kneePoint, anklePoint, lift, active) => {
    const foot = footFrame(kneePoint, anklePoint, lift, surfaces);
    return {
      thigh: limb(hipPoint, kneePoint, active ? working : thigh),
      shin: limb(kneePoint, anklePoint, shin),
      // Loose leg of the shorts, ending in a rounded opening.
      shorts: limb(hipPoint, kneePoint, thigh, { to: .4, grow: .7, flare: .9, endCap: .32 }),
      hem: limb(hipPoint, kneePoint, thigh, { from: .33, to: .4, grow: 1.6, startCap: false, endCap: .32 }),
      sock: limb(kneePoint, anklePoint, shin, { from: .8, to: 1, grow: .25, startCap: false }),
      // Elastic sleeve of the sensor, tight around the bottom of the thigh.
      strap: limb(hipPoint, kneePoint, active ? working : thigh, { from: .56, to: .74, grow: .35, startCap: false, endCap: false }),
      foot,
      ankle: anklePoint,
      shoe: footPoints.map(p => toWorld(anklePoint, foot, p))
    };
  };
  const arm = (shoulderPoint, elbowPoint, handPoint) => {
    const direction = unit(sub(handPoint, elbowPoint));
    const fist = plus(handPoint, times(direction, 1.4));
    return {
      upper: limb(shoulderPoint, elbowPoint, upperArm),
      lower: limb(elbowPoint, handPoint, forearm),
      sleeve: limb(shoulderPoint, elbowPoint, upperArm, { to: .4, grow: .6, endCap: false }),
      fist: limb(handPoint, plus(fist, times(direction, .6)), [[0, 1.9, 1.8], [1, 1.7, 1.6]]),
      hand: handPoint
    };
  };

  const head = headFrame(shoulder, hip, surfaces, floorPose);
  return {
    floorPose,
    near: { leg: leg(hip, knee, ankle, pose.footLift ?? 0, true), arm: arm(shoulder, elbow, hand) },
    far: { leg: leg(farHip, farKnee, farAnkle, 0, pose.bilateral), arm: arm(farShoulder, farElbow, farHand) },
    torso: limb(shoulder, hip, torso),
    shirt: limb(shoulder, hip, torso, { to: .9, grow: .5, endCap: false }),
    shortsTop: limb(shoulder, hip, torso, { from: .74, grow: .45, startCap: false }),
    head,
    neck: limb(plus(shoulder, times(head.up, 1)), plus(head.center, times(head.up, -3)), neck)
  };
}

function bodyPoints(model) {
  const points = [...model.torso.points];
  for (const side of [model.near, model.far]) {
    points.push(...side.leg.thigh.points, ...side.leg.shin.points, ...side.leg.shoe,
      ...side.arm.upper.points, ...side.arm.lower.points);
  }
  return points;
}

// Moves the figure so it rests on the nearest surface. Small gaps close fully,
// larger ones (a jump) fade out so the movement stays continuous.
export function groundPose(pose) {
  const surfaces = exerciseSurfaces(pose);
  // Each point rests on what lies under it: the step top when it is above
  // the step, the floor anywhere else. The closest point decides.
  const below = ([x, y]) => surfaces.step !== null && x > stepLeft && x < stepRight && y < surfaces.step + 4
    ? surfaces.step : surfaces.floor;
  const gap = Math.min(...bodyPoints(build(pose, surfaces)).map(point => below(point) - point[1]));
  const shift = gap * (1 - smooth(3, 8, Math.abs(gap)));
  if (!Number.isFinite(shift) || Math.abs(shift) < .01) return pose;
  const move = ([x, y]) => [x, y + shift];
  return { ...pose, joints: pose.joints.map(move), farLeg: pose.farLeg.map(move) };
}

function drawHead(context, { center, forward, up }) {
  context.save();
  context.transform(forward[0], forward[1], up[0], up[1], center[0], center[1]);
  const face = [[1.8, 5.8], [4.6, 4.1], [5.7, 2.3], [6.0, 1.0], [5.85, .3], [7.05, -1.6], [6.85, -2.05],
    [6.0, -2.25], [6.15, -2.9], [5.8, -3.25], [6.0, -3.8], [5.5, -4.6], [5.35, -5.4], [4.5, -6.35],
    [2.6, -6.55], [.3, -5.4], [-1.2, -2.6]];
  // Skull and face share one outline.
  context.lineWidth = .7;
  context.strokeStyle = colors.outline;
  context.beginPath();
  context.ellipse(0, .3, 6.0, 6.7, 0, 0, Math.PI * 2);
  context.stroke();
  trace(context, face);
  context.stroke();
  context.fillStyle = colors.skin;
  context.beginPath();
  context.ellipse(0, .3, 6.0, 6.7, 0, 0, Math.PI * 2);
  context.fill();
  trace(context, face);
  context.fill();
  // Soft shadow under the jaw and on the back of the head.
  const jaw = context.createLinearGradient(0, 2, 0, -6.5);
  jaw.addColorStop(0, 'rgba(48, 20, 12, 0)');
  jaw.addColorStop(1, 'rgba(48, 20, 12, .22)');
  context.fillStyle = jaw;
  trace(context, face);
  context.fill();

  // Ear.
  ellipse(context, -.5, -.7, 1.45, 2.1, '#b97a51', .1);
  line(context, [[-.2, .6], [-.9, -.4], [-.4, -1.8]], .35, 'rgba(90, 45, 30, .55)');
  // Eye, brow, nose and mouth.
  ellipse(context, 4.75, .95, .95, .55, '#f4efe7');
  ellipse(context, 5.15, .95, .45, .52, '#2a1c14');
  ellipse(context, 5.28, 1.12, .13, .13, '#ffffff');
  line(context, [[3.85, 1.45], [4.8, 1.62], [5.6, 1.4]], .32, '#3a2419');
  line(context, [[3.5, 2.35], [4.6, 2.65], [5.75, 2.35]], .62, colors.hair);
  line(context, [[6.1, -2.05], [6.4, -1.95]], .28, 'rgba(90, 40, 28, .7)');
  line(context, [[5.35, -3.2], [5.95, -3.15]], .3, '#7d3b2d');
  line(context, [[4.4, -.6], [5.0, -1.6]], .3, 'rgba(120, 60, 40, .35)');

  // Short textured hair with a clean hairline.
  context.beginPath();
  context.moveTo(4.9, 3.5);
  context.quadraticCurveTo(6.5, 6.6, 3.0, 8.3);
  context.quadraticCurveTo(-1.6, 9.5, -5.0, 6.7);
  context.quadraticCurveTo(-7.3, 3.6, -6.6, -.5);
  context.quadraticCurveTo(-6.3, -3.2, -5.0, -4.4);
  context.lineTo(-3.3, -3.4);
  context.quadraticCurveTo(-2.7, .3, -1.6, 1.7);
  context.quadraticCurveTo(.4, 2.6, 1.6, 1.9);
  context.lineTo(1.8, .1);
  context.lineTo(2.5, .3);
  context.quadraticCurveTo(2.7, 2.9, 4.9, 3.5);
  context.closePath();
  context.fillStyle = colors.hair;
  context.fill();
  context.lineWidth = .7;
  context.strokeStyle = colors.outline;
  context.stroke();
  for (const [x, y, r] of [[2.2, 6.6, 1.4], [-.8, 7.4, 1.6], [-3.6, 5.9, 1.5], [-5.2, 2.6, 1.4], [.6, 4.6, 1.2],
    [-2.4, 3.4, 1.3], [-4.6, -1.2, 1.1]]) {
    context.beginPath();
    context.arc(x, y, r, Math.PI * .15, Math.PI * .95);
    context.lineWidth = .4;
    context.strokeStyle = colors.hairLight;
    context.stroke();
  }
  context.restore();
}

function drawShoe(context, side) {
  const { shoe, foot, ankle } = side.leg;
  context.lineJoin = 'round';
  trace(context, shoe);
  context.lineWidth = .7;
  context.strokeStyle = colors.outline;
  context.stroke();
  context.fillStyle = colors.shoe;
  context.fill();
  const sole = [[-2.9, -2.4], [6.6, -2.4], [7.3, -2.6], [7.2, -3.0], [5.6, -3.6], [-1.5, -3.6], [-2.8, -3.2]]
    .map(p => toWorld(ankle, foot, p));
  trace(context, sole);
  context.fillStyle = colors.sole;
  context.fill();
  for (const x of [1.6, 2.7, 3.8]) {
    line(context, [toWorld(ankle, foot, [x, 1.4 - x * .38]), toWorld(ankle, foot, [x + .9, .9 - x * .38])], .35, colors.lace);
  }
  line(context, [toWorld(ankle, foot, [-1.8, -1.4]), toWorld(ankle, foot, [3.6, -1.7])], .45, 'rgba(255, 245, 230, .55)');
}

// Without dumbbells, a bottle of water does the job.
function drawWeight(context, hand, equipped = true) {
  if (equipped) {
    drawDumbbell(context, hand);
    return;
  }
  const [x, y] = hand;
  context.save();
  context.translate(x, y);
  context.lineWidth = .5;
  context.strokeStyle = 'rgba(20, 50, 70, .8)';
  context.beginPath();
  context.roundRect(-1.9, -2.5, 3.8, 9.5, 1.2);
  context.fillStyle = 'rgba(132, 200, 236, .9)';
  context.fill();
  context.stroke();
  context.fillStyle = 'rgba(255, 255, 255, .45)';
  context.fillRect(-1.2, -1.6, .8, 7.4);
  context.fillStyle = '#2f7fb4';
  context.fillRect(-1.9, 1.2, 3.8, 2.2);
  context.fillStyle = '#e9eef0';
  context.fillRect(-1, -4, 2, 1.6);
  context.restore();
}

function drawDumbbell(context, [x, y]) {
  context.save();
  context.translate(x, y + .6);
  for (const [radius, fill] of [[3.6, colors.weight], [2.4, '#454e56']]) {
    context.beginPath();
    for (let i = 0; i < 6; i++) context.lineTo(Math.cos(i * Math.PI / 3 + .52) * radius, Math.sin(i * Math.PI / 3 + .52) * radius);
    context.closePath();
    context.fillStyle = fill;
    context.fill();
    if (radius > 3) {
      context.lineWidth = .6;
      context.strokeStyle = 'rgba(15, 18, 22, .8)';
      context.stroke();
    }
  }
  ellipse(context, 0, 0, .9, .9, '#a9afb3');
  context.restore();
}

function glow(context, shapes, center, direction, long, short, effort) {
  if (effort <= .02) return;
  context.save();
  context.beginPath();
  for (const shape of shapes) {
    trace(context, shape.points);
  }
  context.clip();
  context.translate(...center);
  context.rotate(Math.atan2(direction[1], direction[0]));
  context.scale(long, short);
  const gradient = context.createRadialGradient(0, 0, .1, 0, 0, 1);
  gradient.addColorStop(0, `rgba(255, 214, 120, ${.25 + effort * .55})`);
  gradient.addColorStop(.6, `rgba(248, 150, 50, ${.15 + effort * .45})`);
  gradient.addColorStop(1, 'rgba(240, 120, 30, 0)');
  context.fillStyle = gradient;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
}

// The working muscle glows on the bare thigh, below the shorts.
function workingThigh(context, leg, focus, effort) {
  const { from, to, front } = leg.thigh;
  const side = focus === 'quads' ? 1.8 : -1.8;
  const center = plus(mix(from, to, .62), times(front, side));
  glow(context, [leg.thigh], center, sub(to, from), size(sub(to, from)) * .5, 5.4, effort);
}

function drawLeg(context, leg, focus, effort) {
  chain(context, [leg.thigh, leg.shin], colors.skin);
  if (focus) workingThigh(context, leg, focus, effort);
  chain(context, [leg.sock], colors.sock, false);
  chain(context, [leg.shorts], colors.shorts);
  // Hem band following the round opening, and the side stripe.
  context.save();
  trace(context, leg.shorts.points);
  context.clip();
  context.lineWidth = .8;
  context.strokeStyle = colors.outline;
  trace(context, leg.hem.points);
  context.stroke();
  context.fillStyle = 'rgba(12, 16, 22, .35)';
  context.fill();
  const { from, to } = leg.thigh;
  line(context, [mix(from, to, .02), mix(from, to, .33)], .9, colors.shortsAccent);
  context.restore();
}

// The IMU sensor: a sleeve like a knee brace pulled up onto the thigh, with
// its case on the visible side. The LED brightens with the contraction.
const strapEdges = [.565, .735];
const podSpot = .65;

function drawSensor(context, leg, effort) {
  const { strap, thigh: { from, to, front, table } } = leg;
  const axis = sub(to, from);
  const across = (t, extra) => {
    const [f, b] = sample(table, t);
    const center = plus(from, times(axis, t));
    return [plus(center, times(front, f + extra)), plus(center, times(front, -b - extra))];
  };
  chain(context, [strap], colors.strap);
  context.save();
  trace(context, strap.points);
  context.clip();
  for (const t of strapEdges) line(context, across(t, 1), .6, colors.strapTrim);
  context.restore();

  const [f, b] = sample(table, podSpot);
  const center = plus(plus(from, times(axis, podSpot)), times(front, (f - b) / 2));
  context.save();
  context.translate(...center);
  context.rotate(Math.atan2(axis[1], axis[0]));
  context.beginPath();
  context.roundRect(-2.4, -1.75, 4.8, 3.5, 1);
  context.fillStyle = colors.pod;
  context.fill();
  context.lineWidth = .45;
  context.strokeStyle = colors.outline;
  context.stroke();
  context.beginPath();
  context.roundRect(-1.7, -1.15, 3.4, 2.3, .6);
  context.fillStyle = colors.podFace;
  context.fill();
  ellipse(context, 1.1, -.5, .75, .75, `rgba(63, 208, 143, ${.12 + .3 * effort})`);
  ellipse(context, 1.1, -.5, .38, .38, `rgba(63, 208, 143, ${.6 + .4 * effort})`);
  context.restore();
}

function drawArm(context, arm) {
  chain(context, [arm.upper, arm.lower, arm.fist], colors.skin);
  chain(context, [arm.sleeve], colors.shirt);
  const { from, to } = arm.upper;
  const front = arm.upper.front;
  line(context, [plus(mix(from, to, .38), times(front, 3.4)), plus(mix(from, to, .38), times(front, -3.2))], .5,
    'rgba(16, 70, 66, .7)');
}

export function drawExerciseFigure(context, pose) {
  const surfaces = exerciseSurfaces(pose);
  const model = build(pose, surfaces);
  const { near, far, floorPose } = model;
  const bilateral = pose.bilateral;
  const effort = pose.effort ?? 0;

  // Head rests on the mat when lying down.
  if (floorPose) {
    const lowest = model.head.center[1] + 6.9 * Math.max(Math.abs(model.head.forward[1]), Math.abs(model.head.up[1]));
    const correction = Math.max(-4, Math.min(4, surfaces.floor - .2 - lowest));
    model.head.center = plus(model.head.center, [0, correction]);
    model.neck = limb(plus(pose.joints[1], times(model.head.up, 1)), plus(model.head.center, times(model.head.up, -3)), neck);
  }

  const thighFocus = pose.focus === 'hips' ? 'hamstrings' : pose.focus;
  context.save();
  context.save();
  context.filter = 'brightness(.74)';
  if (pose.weight) drawWeight(context, far.arm.hand, pose.equipment);
  drawArm(context, far.arm);
  drawLeg(context, far.leg, bilateral && thighFocus, effort);
  drawShoe(context, far);
  context.restore();

  drawLeg(context, near.leg, thighFocus, pose.focus === 'hips' ? effort * .8 : effort);
  drawShoe(context, near);
  drawSensor(context, near.leg, effort);

  chain(context, [model.neck], colors.skin);
  chain(context, [model.shortsTop], colors.shorts);
  chain(context, [model.shirt], colors.shirt);
  // Contrasting panel across the chest of the tee.
  const { from, to, front } = model.torso;
  line(context, [plus(mix(from, to, .12), times(front, 5.2)), plus(mix(from, to, .5), times(front, -1.5)),
    plus(mix(from, to, .86), times(front, -5.6))], 1.1, colors.shirtAccent);
  drawHead(context, model.head);
  drawArm(context, near.arm);
  if (pose.weight) drawWeight(context, near.arm.hand, pose.equipment);
  context.restore();
}


function arrow(context, tail, tip, alpha) {
  const direction = unit(sub(tip, tail));
  const side = [-direction[1], direction[0]];
  const neck = sub(tip, times(direction, 3.6));
  const head = [tip, plus(neck, times(side, 3)), plus(neck, times(side, -3))];
  context.save();
  context.globalAlpha = alpha;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const [width, color] of [[3.4, '#fff6e6'], [1.9, '#f07a3a']]) {
    context.beginPath();
    context.moveTo(...tail);
    context.lineTo(...neck);
    context.lineWidth = width;
    context.strokeStyle = color;
    context.stroke();
    context.beginPath();
    head.forEach(point => context.lineTo(...point));
    context.closePath();
    context.lineWidth = width - 1.9;
    context.fillStyle = color;
    if (width > 2) {
      context.lineWidth = 1.5;
      context.stroke();
    }
    context.fill();
  }
  context.restore();
}

// Movement and pressure arrows, drawn with a light outline so they read on
// any background.
export function drawArrow(context, tail, tip, alpha = 1) {
  arrow(context, tail, tip, alpha);
}

// Static contractions show where the pressure goes: an arrow that grows with
// the effort and a ripple where the body presses on its support.
export function drawPress(context, pose, press) {
  const effort = pose.effort ?? 0;
  if (!press || effort < .04) return;
  const point = pose.joints[press.joint];
  const direction = unit(press.direction);
  const surfaces = exerciseSurfaces(pose);
  const length = 6 + 6 * effort;
  const alpha = .35 + .65 * effort;
  if (press.mode === 'push') {
    const tip = sub(point, times(direction, press.reach));
    arrow(context, sub(tip, times(direction, length)), tip, alpha);
    const contact = [point[0] + (press.contactShift ?? 0), surfaces.floor];
    for (const [k, fade] of [[1, 1], [1.7, .5]]) {
      context.beginPath();
      context.ellipse(contact[0], contact[1], (3 + 5 * effort) * k, (1 + .8 * effort) * k, 0, 0, Math.PI * 2);
      context.lineWidth = .7;
      context.strokeStyle = `rgba(255, 170, 90, ${alpha * fade})`;
      context.stroke();
    }
  } else {
    const tail = plus(point, times(direction, press.reach));
    arrow(context, tail, plus(tail, times(direction, length)), alpha);
    context.beginPath();
    context.arc(point[0], point[1], 2.5 + 3 * effort, 0, Math.PI * 2);
    context.lineWidth = .7;
    context.strokeStyle = `rgba(255, 170, 90, ${alpha})`;
    context.stroke();
  }
}

// The scene is mirrored for the right leg: text is flipped back to stay readable.
function readableText(context, text, x, y) {
  if (context.getTransform().a >= 0) {
    context.fillText(text, x, y);
    return;
  }
  context.save();
  context.translate(x, y);
  context.scale(-1, 1);
  context.fillText(text, 0, 0);
  context.restore();
}

function tag(context, text, [x, y], align = 'left') {
  context.save();
  context.font = '600 2.7px sans-serif';
  const width = context.measureText(text).width + 3.4;
  const left = align === 'left' ? x : x - width;
  context.beginPath();
  context.roundRect(left, y - 2.5, width, 4.4, 2.2);
  context.fillStyle = 'rgba(16, 24, 32, .86)';
  context.fill();
  context.lineWidth = .4;
  context.strokeStyle = '#3fd08f';
  context.stroke();
  context.fillStyle = '#f4fff8';
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  readableText(context, text, left + width / 2, y - .25);
  context.restore();
}

function badge(context, number, [x, y]) {
  context.beginPath();
  context.arc(x, y, 2.1, 0, Math.PI * 2);
  context.fillStyle = '#3fd08f';
  context.fill();
  context.lineWidth = .5;
  context.strokeStyle = '#0f2a1e';
  context.stroke();
  context.fillStyle = '#0f2a1e';
  context.font = '700 2.8px sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  readableText(context, number, x, y + .2);
  context.textAlign = 'left';
}

// Low, solid anchor for the elastic: a wall bar fixed to the dojo wall.
const anchorX = 9.5;

export function drawEquipmentBehind(context, pose) {
  const { floor } = exerciseSurfaces(pose);
  if (pose.prop === 'band' && pose.equipment !== false) {
    const wood = context.createLinearGradient(anchorX - 3, 0, anchorX + 3, 0);
    wood.addColorStop(0, '#6b4a30');
    wood.addColorStop(.5, '#a87a4f');
    wood.addColorStop(1, '#5e4029');
    context.fillStyle = wood;
    context.fillRect(anchorX - 2.6, floor - 46, 5.2, 46);
    context.fillStyle = '#3a2a1c';
    context.fillRect(anchorX - 3.2, floor - 1.6, 6.4, 1.6);
    context.beginPath();
    context.arc(anchorX + 2.8, floor - 5, 1.5, 0, Math.PI * 2);
    context.lineWidth = .8;
    context.strokeStyle = '#c9d0d4';
    context.stroke();
  }
  if (pose.equipment !== false) return;
  if (pose.prop === 'chair') {
    // Edge of a bed: headboard, frame, mattress and a folded blanket.
    context.fillStyle = '#6e4b31';
    context.fillRect(18, 50, 5, floor - 50);
    context.fillRect(24, 92, 3, floor - 92);
    context.fillRect(76, 92, 3, floor - 92);
    context.fillStyle = '#8a6241';
    context.fillRect(20, 85, 61, 7);
    context.beginPath();
    context.roundRect(21, 75.8, 60, 10.2, 2.2);
    context.fillStyle = '#e8e2d6';
    context.fill();
    context.beginPath();
    context.roundRect(21, 75.8, 30, 10.4, 2.2);
    context.fillStyle = '#4f7896';
    context.fill();
    context.beginPath();
    context.ellipse(28, 74, 6, 2.6, -.05, 0, Math.PI * 2);
    context.fillStyle = '#f6f3ec';
    context.fill();
    context.fillStyle = 'rgba(0, 0, 0, .18)';
    context.fillRect(21, 84.4, 60, 1.6);
  } else if (pose.prop === 'step') {
    // The first steps of a wooden staircase.
    const steps = [[stepLeft, exerciseSurfaces(pose).step], [112, 66.5], [136, 45]];
    steps.forEach(([x, top], i) => {
      const riser = context.createLinearGradient(0, top, 0, floor);
      riser.addColorStop(0, '#8a6342');
      riser.addColorStop(1, '#5d4029');
      context.fillStyle = riser;
      context.fillRect(x, top, 160 - x, floor - top);
      context.fillStyle = '#c0915f';
      context.fillRect(x - 1.2, top - 1.6, 160 - x + 1.2, 2.4);
      context.fillStyle = 'rgba(0, 0, 0, .25)';
      context.fillRect(x, top + .8, 160 - x, 1);
      if (i === 0) {
        context.fillStyle = '#4a3322';
        context.fillRect(x + 1, top + 2, 1.2, floor - top - 2);
      }
    });
  }
}


// The elastic: from the low anchor (1) to a loop around the ankle (2).
export function drawEquipmentFront(context, pose) {
  if (pose.prop !== 'band' || pose.equipment === false) return;
  const { floor } = exerciseSurfaces(pose);
  const ankle = pose.joints[4];
  const ring = [anchorX + 2.8, floor - 5];
  const loop = [ankle[0] + .6, ankle[1] + .3];
  const stretch = Math.min(1, size(sub(loop, ring)) / 45);
  context.save();
  context.lineCap = 'round';
  for (const [width, color] of [[2.8, '#14563d'], [2.0 - stretch * .5, '#36c486']]) {
    context.beginPath();
    context.moveTo(...ring);
    context.lineTo(...loop);
    context.lineWidth = width;
    context.strokeStyle = color;
    context.stroke();
  }
  context.beginPath();
  context.ellipse(loop[0], loop[1], 2.6, 2.1, 0, 0, Math.PI * 2);
  context.lineWidth = 1.5;
  context.strokeStyle = '#36c486';
  context.stroke();
  // Numbered markers with a dashed leader to the exact spot.
  const markers = [['1', ring, [anchorX + 6, floor + 4.5], 'Attache solide, au ras du sol'],
    ['2', loop, [loop[0] + 4, loop[1] - 12], 'Boucle autour de la cheville']];
  for (const [number, target, spot, text] of markers) {
    context.beginPath();
    context.setLineDash([1.2, 1]);
    context.moveTo(...spot);
    context.lineTo(...target);
    context.lineWidth = .45;
    context.strokeStyle = '#3fd08f';
    context.stroke();
    context.setLineDash([]);
    badge(context, number, spot);
    if (pose.training) tag(context, text, [spot[0] + 2.9, spot[1]]);
  }
  context.restore();
}
