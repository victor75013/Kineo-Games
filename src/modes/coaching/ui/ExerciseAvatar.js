const profiles = new Image();
const torsos = new Image();
profiles.src = new URL('../../../../assets/coaching/art/athlete-profiles.png', import.meta.url);
torsos.src = new URL('../../../../assets/coaching/art/athlete-torsos.png', import.meta.url);

const assetsReady = Promise.all([profiles.decode(), torsos.decode()]).then(() => true, () => false);

// Joint positions are measured in half-resolution pixels from each sprite's upper-left corner.
const rigs = [
  {
    origin: [111, 21], neck: [77, 91], shoulder: [73, 110], elbow: [68, 166], wrist: [77, 221],
    hip: [82, 220], knee: [77, 300], ankle: [66, 381],
    head: [[-4, -4], [113, -4], [119, 90], [89, 84], [86, 97], [66, 94], [66, 72], [-4, 97]],
    arm: [[-4, 93], [80, 93], [93, 117], [82, 146], [76, 173], [82, 202],
      [86, 224], [91, 250], [60, 257], [57, 210], [55, 170], [52, 124]],
    torso: { origin: [94, 105], width: 139, shoulder: [54, 57], hip: [65, 265] }
  },
  {
    origin: [512, 28], neck: [90, 86], shoulder: [72, 113], elbow: [70, 165], wrist: [77, 221],
    hip: [82, 221], knee: [78, 301], ankle: [68, 375],
    head: [[-4, -4], [124, -4], [126, 80], [101, 80], [101, 92], [82, 90], [75, 71], [-4, 102]],
    arm: [[45, 93], [86, 95], [91, 120], [86, 149], [80, 171], [83, 200],
      [87, 223], [94, 247], [61, 253], [60, 212], [52, 171], [51, 125]],
    torso: { origin: [487, 78], width: 169, shoulder: [70, 76], hip: [103, 273] }
  },
  {
    origin: [1015, 33], neck: [42, 78], shoulder: [26, 107], elbow: [22, 163], wrist: [29, 216],
    hip: [47, 220], knee: [42, 295], ankle: [27, 375],
    head: [[-4, -4], [83, -4], [83, 72], [52, 73], [49, 87], [25, 82], [22, 66], [-4, 70]],
    arm: [[-4, 90], [35, 91], [43, 111], [37, 135], [32, 159], [33, 187],
      [37, 208], [47, 234], [44, 250], [14, 248], [11, 211], [6, 170], [-4, 126]],
    torso: { origin: [967, 91], width: 140, shoulder: [45, 59], hip: [71, 269] }
  },
  {
    origin: [1457, 29], neck: [44, 79], shoulder: [27, 109], elbow: [25, 164], wrist: [33, 216],
    hip: [44, 220], knee: [40, 295], ankle: [29, 376],
    head: [[-4, -4], [83, -4], [83, 75], [54, 74], [50, 88], [27, 82], [23, 65], [-4, 65]],
    arm: [[-4, 91], [34, 91], [48, 113], [38, 139], [32, 165], [36, 193],
      [43, 218], [50, 237], [46, 253], [15, 251], [14, 214], [7, 171], [-4, 126]],
    torso: { origin: [1404, 91], width: 141, shoulder: [46, 59], hip: [74, 269] }
  }
];

const cachedParts = [];
const length = ([x, y], [u, v]) => Math.hypot(u - x, v - y);
const angle = ([x, y], [u, v]) => Math.atan2(v - y, u - x);

function extract(image, origin, polygon, contour) {
  const x = Math.floor(Math.min(...polygon.map(point => point[0])));
  const y = Math.floor(Math.min(...polygon.map(point => point[1])));
  const width = Math.ceil(Math.max(...polygon.map(point => point[0]))) - x;
  const height = Math.ceil(Math.max(...polygon.map(point => point[1]))) - y;
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const context = canvas.getContext('2d');
  context.scale(2, 2);
  context.translate(-x, -y);
  for (const outline of contour ? [polygon, contour] : [polygon]) {
    context.beginPath();
    for (const [px, py] of outline) context.lineTo(px, py);
    context.closePath();
    context.clip();
  }
  context.drawImage(image, -origin[0] / 2, -origin[1] / 2, image.naturalWidth / 2, image.naturalHeight / 2);
  return { canvas, x, y, width, height };
}

function strip(rig, from, to, startWidth, endWidth, startOverlap, endOverlap, contour) {
  const theta = angle(from, to);
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const place = ([x, y], along, across) => [x + c * along - s * across, y + s * along + c * across];
  const cap = (point, reach, width, reverse) => Array.from({ length: 11 }, (_, i) => {
    const turn = Math.PI * i / 10;
    return place(point, Math.sin(turn) * reach, Math.cos(turn) * width * (reverse ? -1 : 1));
  });
  return extract(profiles, rig.origin,
    [...cap(from, -startOverlap, startWidth, true), ...cap(to, endOverlap, endWidth, false)], contour);
}

function buildParts(rig) {
  const { width } = rig.torso;
  const hem = rig.torso.hip[1] + 24;
  const [ankleX, ankleY] = rig.ankle;
  return {
    head: extract(profiles, rig.origin, rig.head),
    torso: extract(torsos, rig.torso.origin, [[0, 0], [width, 0], [width, hem - 6], [width * .49, hem], [0, hem - 10]]),
    upperArm: strip(rig, rig.shoulder, rig.elbow, 27, 22, 20, 10, rig.arm),
    forearm: strip(rig, rig.elbow, rig.wrist, 22, 20, 10, 30, rig.arm),
    thigh: strip(rig, rig.hip, rig.knee, 39, 23, 6, 8),
    calf: strip(rig, rig.knee, rig.ankle, 23, 15, 8, 8),
    shoe: extract(profiles, rig.origin, [[ankleX - 20, ankleY - 5], [ankleX + 21, ankleY - 5],
      [ankleX + 54, ankleY + 13], [ankleX + 56, ankleY + 46], [ankleX - 23, ankleY + 46]])
  };
}

function paint(context, part, from, dest, rotation, scaleAlong, scaleAcross, sourceAngle = 0) {
  context.save();
  context.translate(...dest);
  context.rotate(rotation);
  context.scale(scaleAlong, scaleAcross);
  context.rotate(-sourceAngle);
  context.drawImage(part.canvas, part.x - from[0], part.y - from[1], part.width, part.height);
  context.restore();
}

function bone(context, part, from, to, start, end, thickness) {
  paint(context, part, from, start, angle(start, end), Math.max(.03, length(start, end) / length(from, to)),
    thickness, angle(from, to));
}

function lightRegion(context, [x, y], direction, longRadius, shortRadius, effort) {
  context.save();
  context.translate(x, y);
  context.rotate(direction);
  context.scale(longRadius, shortRadius);
  const glow = context.createRadialGradient(0, 0, .13, 0, 0, 1);
  glow.addColorStop(0, `rgba(255, 232, 153, ${.35 + effort * .55})`);
  glow.addColorStop(.58, `rgba(250, 174, 53, ${.23 + effort * .53})`);
  glow.addColorStop(.85, `rgba(237, 129, 20, ${.1 + effort * .36})`);
  glow.addColorStop(1, 'rgba(237, 129, 20, 0)');
  context.fillStyle = glow;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
}

export function lightWorkingLeg(context, hip, knee, focus, effort) {
  const thighAngle = angle(hip, knee);
  const front = focus === 'quads' ? 1 : -1;
  const center = [
    hip[0] * .53 + knee[0] * .47 + Math.sin(thighAngle) * 2 * front,
    hip[1] * .53 + knee[1] * .47 - Math.cos(thighAngle) * 2 * front
  ];
  lightRegion(context, center, thighAngle, length(hip, knee) * .46, 4.9, effort);
}

export function onExerciseAvatarReady(redraw) {
  if (!profiles.complete || !torsos.complete) assetsReady.then(ready => { if (ready) redraw(); });
}

export const paintedAvatarReady = () => Boolean(profiles.naturalWidth && torsos.naturalWidth);

export function drawExerciseAvatar(context, pose, avatar) {
  if (!profiles.naturalWidth || !torsos.naturalWidth) return false;
  const rig = rigs[avatar];
  const parts = cachedParts[avatar] ??= buildParts(rig);
  const [head, shoulder, hip, knee, ankle, elbow, hand] = pose.joints;
  const floorPose = pose.prop === 'mat' || pose.prop === 'band';
  const prone = pose.prop === 'band';
  const spine = angle(hip, shoulder);
  const thickness = floorPose ? .145 : .167;

  function leg(far, joint, foot) {
    const upper = [hip[0] - (far ? 1.5 : 0), hip[1] - (far ? 1 : 0)];
    const width = far ? thickness * .9 : thickness;
    bone(context, parts.thigh, rig.hip, rig.knee, upper, joint, width);
    bone(context, parts.calf, rig.knee, rig.ankle, joint, foot, width);
    if (pose.focus !== 'hips' && (!far || pose.bilateral)) {
      lightWorkingLeg(context, upper, joint, pose.focus, pose.effort);
    }

    const lift = far ? 0 : pose.footLift;
    const planted = foot[1] >= 102 || (pose.prop === 'step' && foot[1] > 80 && foot[1] < 86);
    const extended = Math.abs(foot[0] - joint[0]) > Math.abs(foot[1] - joint[1]) * 1.35;
    const footAngle = floorPose
      ? (prone || !extended ? 0 : -.78 - lift * .3)
      : (planted ? 0 : Math.min(.38, Math.max(-.55, angle(joint, foot) - Math.PI / 2)));
    const scale = far ? .117 : .131;
    paint(context, parts.shoe, rig.ankle, foot, footAngle, prone ? -scale : scale, scale);
  }

  function arm(far, joint, wrist) {
    const root = [shoulder[0] - (far ? 2 : 0), shoulder[1] - (far ? 1 : 0)];
    const width = far ? thickness * .88 : thickness;
    bone(context, parts.upperArm, rig.shoulder, rig.elbow, root, joint, width);
    bone(context, parts.forearm, rig.elbow, rig.wrist, joint, wrist, width);
  }

  context.save();
  if (floorPose) {
    context.beginPath();
    context.rect(0, 0, 152, 111.5);
    context.clip();
  }
  context.save();
  context.filter = 'brightness(.76)';
  leg(true, ...pose.farLeg);
  if (!floorPose) arm(true, [elbow[0] - 3, elbow[1] - 1], [hand[0] - 5, hand[1] - 3]);
  context.restore();
  leg(false, knee, ankle);
  bone(context, parts.torso, rig.torso.hip, rig.torso.shoulder, hip, shoulder, floorPose ? .113 : .126);
  if (pose.focus === 'hips') {
    lightRegion(context, [hip[0] - 2, hip[1] + 1], spine, 9.5, 6, pose.effort);
    lightWorkingLeg(context, hip, knee, 'hamstrings', pose.effort * .7);
  }

  // The head stays supported on the mat even when the spine rises during a bridge.
  const neckAnchor = floorPose
    ? [head[0] + (prone ? -9 : 11), head[1] + 6]
    : [head[0] - 2, head[1] + 13];
  const headAngle = floorPose ? (prone ? 1.44 : -1.50) : (spine + Math.PI / 2) * .6;
  paint(context, parts.head, rig.neck, neckAnchor, headAngle, .203, .203);
  arm(false, elbow, hand);
  context.restore();
  return true;
}
