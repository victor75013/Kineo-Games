import { getRunnerCharacter, RUNNER_CHARACTERS } from '../../runner/theme/wardrobe.js';
import { drawExerciseAvatar } from './ExerciseAvatar.js';

// Side-view joint positions inside a 152 × 120 drawing. Each pair shows
// the start and end of the movement using the same viewpoint.
const standing = [[74, 15], [72, 32], [72, 63], [72, 86], [72, 107], [75, 49], [76, 64]];
const squat = [[86, 39], [80, 55], [63, 76], [93, 79], [76, 107], [99, 65], [105, 50]];
const shallowSquat = [[81, 26], [77, 42], [67, 68], [86, 86], [74, 107], [89, 49], [105, 47]];
const seated = [[59, 27], [59, 43], [60, 72], [85, 73], [85, 106], [67, 57], [75, 71]];
const flat = [[28, 91], [43, 101], [75, 102], [102, 102], [127, 105], [59, 103], [73, 104]];
const bent = [[28, 91], [43, 101], [74, 102], [98, 75], [121, 106], [58, 103], [73, 104]];
const prone = [[127, 89], [109, 101], [77, 101], [52, 103], [25, 106], [122, 106], [134, 105]];

const poses = {
  quadriceps: [
    { joints: flat, prop: 'mat', farLeg: [[91, 77], [111, 106]] },
    { joints: flat, prop: 'mat', farLeg: [[91, 77], [111, 106]], highlight: 'thigh', footLift: 1 }
  ],
  straightLeg: [
    { joints: flat, prop: 'mat', farLeg: [[97, 77], [117, 106]] },
    { joints: [...flat.slice(0, 3), [97, 86], [120, 71], ...flat.slice(5)], prop: 'mat', farLeg: [[97, 77], [117, 106]] }
  ],
  hamstringIso: [
    { joints: seated, prop: 'chair', farLeg: [[82, 77], [105, 100]] },
    { joints: seated, prop: 'chair', farLeg: [[82, 77], [105, 100]], highlight: 'thigh' }
  ],
  heelPress: [{ joints: bent, prop: 'mat' }, { joints: bent, prop: 'mat', highlight: 'heel' }],
  kneeExtension: [
    { joints: seated, prop: 'chair' },
    { joints: [...seated.slice(0, 4), [116, 73], ...seated.slice(5)], prop: 'chair', farLeg: [[82, 75], [82, 106]] }
  ],
  miniSquat: [{ joints: standing }, { joints: shallowSquat }],
  standingCurl: [
    { joints: standing },
    { joints: [...standing.slice(0, 4), [52, 68], ...standing.slice(5)], farLeg: [[72, 86], [72, 107]] }
  ],
  bridge: [
    { joints: bent, prop: 'mat' },
    { joints: [[28, 91], [43, 101], [76, 79], [99, 70], [121, 106], [57, 103], [72, 105]], prop: 'mat' }
  ],
  stepUp: [
    { joints: [[58, 17], [57, 34], [57, 64], [81, 73], [98, 83], [67, 48], [76, 52]], prop: 'step', farLeg: [[55, 85], [54, 107]] },
    { joints: [[100, 4], [98, 21], [98, 46], [98, 66], [98, 84], [102, 35], [106, 49]], prop: 'step', farLeg: [[89, 66], [91, 84]] }
  ],
  squat: [{ joints: standing }, { joints: squat }],
  bandCurl: [
    { joints: prone, prop: 'band' },
    { joints: [...prone.slice(0, 4), [42, 75], ...prone.slice(5)], prop: 'band', farLeg: [[47, 104], [20, 106]] }
  ],
  deadlift: [
    { joints: standing, weight: true },
    { joints: [[100, 48], [89, 61], [59, 63], [70, 88], [69, 107], [90, 77], [89, 93]], weight: true }
  ],
  singleSquat: [
    { joints: standing, farLeg: [[85, 83], [104, 96]] },
    { joints: squat, farLeg: [[92, 83], [118, 93]] }
  ],
  stepDown: [
    { joints: [[95, 4], [94, 21], [95, 46], [96, 65], [96, 84], [91, 36], [89, 52]], prop: 'step', farLeg: [[86, 67], [80, 86]] },
    { joints: [[99, 24], [94, 41], [84, 64], [105, 68], [96, 84], [105, 49], [116, 53]], prop: 'step', farLeg: [[77, 85], [68, 107]] }
  ],
  singleDeadlift: [
    { joints: standing },
    { joints: [[113, 52], [100, 63], [70, 66], [75, 86], [73, 107], [103, 78], [103, 93]], farLeg: [[47, 67], [25, 73]] }
  ],
  eccentricCurl: [
    { joints: [...prone.slice(0, 4), [46, 75], ...prone.slice(5)], prop: 'band', farLeg: [[47, 104], [20, 106]] },
    { joints: prone, prop: 'band' }
  ],
  landing: [
    { joints: standing.map(([x, y]) => [x, y - 10]) },
    { joints: shallowSquat }
  ],
  direction: [
    { joints: [[74, 17], [71, 34], [65, 64], [85, 80], [95, 102], [66, 50], [83, 47]], farLeg: [[52, 82], [41, 104]] },
    { joints: [[58, 27], [62, 44], [72, 68], [57, 87], [51, 107], [82, 57], [94, 54]], farLeg: [[91, 82], [110, 102]] }
  ]
};

const oneLeg = 'Une jambe travaille';
const bothLegs = 'Les deux jambes ensemble';
const movementCues = {
  quadriceps: [oneLeg, 'Relâche la cuisse', 'Contracte la cuisse, genou vers le tapis', 3, [0, 1]],
  straightLeg: [oneLeg, 'Jambe tendue au départ', 'La jambe tendue se soulève', 4],
  hamstringIso: [oneLeg, 'Relâche l’arrière de la cuisse', 'Contracte contre l’autre jambe, sans mouvement', 4, [-1, 0]],
  heelPress: [oneLeg, 'Talon posé au départ', 'Le talon presse vers le tapis', 4, [0, 1]],
  kneeExtension: [oneLeg, 'Genou plié au départ', 'Le bas de la jambe se relève', 4],
  miniSquat: [bothLegs, 'Debout, pieds au sol', 'Les deux genoux fléchissent légèrement', 2],
  standingCurl: [oneLeg, 'Debout, une jambe en appui', 'Le talon remonte en pliant le genou', 4],
  bridge: [bothLegs, 'Bassin au sol, deux pieds en appui', 'Le bassin se soulève', 2],
  stepUp: [oneLeg, 'Un pied sur la marche', 'Le corps monte sur la marche', 2],
  squat: [bothLegs, 'Debout, pieds au sol', 'Le bassin descend et les genoux fléchissent', 2],
  bandCurl: [oneLeg, 'Jambe tendue au départ', 'Le genou se plie contre l’élastique', 4],
  deadlift: [bothLegs, 'Debout, deux pieds en appui', 'Les hanches reculent et le buste s’incline', 2],
  singleSquat: [oneLeg, 'Debout sur un pied', 'La jambe d’appui fléchit', 2],
  stepDown: [oneLeg, 'Un pied reste sur la marche', 'Le corps descend sous contrôle', 2],
  singleDeadlift: [oneLeg, 'Debout sur un pied', 'Le buste s’incline et l’autre jambe part en arrière', 1],
  eccentricCurl: [oneLeg, 'Genou plié au départ', 'La jambe se déplie lentement', 4],
  landing: [bothLegs, 'Les pieds quittent le sol', 'Les deux jambes amortissent la réception', 2],
  direction: ['Appuis alternés', 'Un appui prépare le changement de direction', 'Le poids passe sur l’autre appui', 2, [-1, 0]]
};

const ink = '#354351';
function outfitColor(value) {
  return `#${value.toString(16).padStart(6, '0')}`;
}

function stroke(context, points, width, color) {
  context.beginPath();
  context.moveTo(...points[0]);
  for (const point of points.slice(1)) context.lineTo(...point);
  context.lineWidth = width;
  context.strokeStyle = color;
  context.stroke();
}

function limb(context, points, width, color) {
  stroke(context, points, width + 1.8, ink);
  stroke(context, points, width, color);
}

function backLeg({ joints: [, , , knee, ankle], farLeg }) {
  return farLeg ?? [[knee[0] - 5, knee[1] + 1], [ankle[0] - 5, ankle[1]]];
}

function drawPose(context, pose, character, avatar, top, height) {
  const { joints, prop, farLeg, weight, highlight, footLift } = pose;
  const [head, shoulder, hip, knee, ankle, elbow, hand] = joints;
  const { skin, hair, shirt, pants, shorts, longSleeves } = character;
  const legColor = shorts ? skin : pants;
  context.lineJoin = context.lineCap = 'round';
  stroke(context, [[14, 113], [138, 113]], 1, '#d4d8da');
  if (prop === 'mat' || prop === 'band') stroke(context, [[20, 111], [138, 111]], 4, '#a7b9b5');
  if (prop === 'chair') stroke(context, [[47, 111], [47, 59], [47, 78], [76, 78], [76, 111]], 3, '#748493');
  if (prop === 'step') {
    context.fillStyle = '#d7dfdf';
    context.fillRect(88, 88, 39, 24);
    context.strokeStyle = '#748493';
    context.lineWidth = 1.3;
    context.strokeRect(88, 88, 39, 24);
  }
  if (prop === 'band') stroke(context, [[16, 110], [ankle[0], ankle[1]]], 1.8, '#5d8a70');

  if (drawExerciseAvatar(context, pose, avatar, top, height)) return;

  const [backKnee, backAnkle] = farLeg;
  limb(context, [hip, backKnee], 8, pants);
  limb(context, [backKnee, backAnkle], 6, legColor);
  limb(context, [backAnkle, [backAnkle[0] + 6, backAnkle[1] + 3]], 4, '#f2eee3');
  limb(context, [hip, knee], 11, highlight === 'thigh' ? '#e7aa7b' : pants);
  limb(context, [knee, ankle], 7, legColor);
  limb(context, [ankle, [ankle[0] + 8 - 3 * footLift, ankle[1] + 3 - 13 * footLift]], 4.5,
    highlight === 'heel' ? '#e7aa7b' : '#f2eee3');
  limb(context, [shoulder, hip], 15, shirt);
  limb(context, [[head[0], head[1] + 11], shoulder], 5, skin);
  limb(context, [shoulder, elbow, hand], 6, skin);
  if (longSleeves) limb(context, [shoulder, elbow], 7, shirt);
  if (weight) stroke(context, [[hand[0] - 5, hand[1]], [hand[0] + 5, hand[1]]], 5, ink);
  context.beginPath();
  context.ellipse(head[0], head[1] + 6, 6, 8, 0, 0, Math.PI * 2);
  context.fillStyle = skin;
  context.fill();
  context.strokeStyle = ink;
  context.lineWidth = 1.2;
  context.stroke();
  stroke(context, [[head[0] - 5, head[1] + 4], [head[0] - 3, head[1]], [head[0] + 4, head[1] + 1]], 3, hair);
  stroke(context, [[head[0] + 3, head[1] + 5], [head[0] + 4, head[1] + 5]], 1, ink);
  stroke(context, [[head[0] + 4, head[1] + 10], [head[0] + 5, head[1] + 10]], 1, ink);
}

function interpolate(from, to, amount) {
  return from.map(([x, y], index) => {
    const [targetX, targetY] = to[index];
    return [x + (targetX - x) * amount, y + (targetY - y) * amount];
  });
}

function drawCue(context, [x, y], [dx, dy], top, bottom, staticPress) {
  const length = Math.hypot(dx, dy);
  if (!length) return;
  const ux = dx / length;
  const uy = dy / length;
  const offset = staticPress ? 0 : uy > 0 ? 21 : -21;
  const tipX = Math.max(12, Math.min(140, x + uy * offset + ux * 7));
  const tipY = Math.max(top + 12, Math.min(bottom - 10, y - ux * offset + (staticPress ? -9 : uy * 7)));
  stroke(context, [[tipX - ux * 15, tipY - uy * 15], [tipX, tipY]], 2, '#99512c');
  stroke(context, [[tipX - ux * 5 + uy * 4, tipY - uy * 5 - ux * 4], [tipX, tipY],
    [tipX - ux * 5 - uy * 4, tipY - uy * 5 + ux * 4]], 2, '#99512c');
}

export function createExerciseIllustration(key, onPlay) {
  const figure = document.createElement('figure');
  figure.className = 'coaching-exercise-illustration';
  const canvas = document.createElement('canvas');
  canvas.width = 456;
  canvas.setAttribute('aria-hidden', 'true');
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'coaching-demo-play';
  play.textContent = 'Lire le mouvement';
  const [from, to] = poses[key];
  const floorExercise = from.prop === 'mat' || from.prop === 'band';
  const frameHeight = floorExercise ? 76 : 120;
  const offset = floorExercise ? -44 : 0;
  canvas.height = frameHeight * 3;
  const caption = document.createElement('figcaption');
  const [stance, restText, actionText, cueJoint, overrideDirection] = movementCues[key];
  const stanceLabel = document.createElement('strong');
  stanceLabel.className = 'coaching-exercise-stance';
  stanceLabel.textContent = stance;
  const [startX, startY] = from.joints[cueJoint];
  const [endX, endY] = to.joints[cueJoint];
  const direction = overrideDirection ?? [endX - startX, endY - startY];
  figure.append(stanceLabel, canvas, caption, play);

  const fromBack = backLeg(from);
  const toBack = backLeg(to);
  const avatar = getRunnerCharacter();
  const preset = RUNNER_CHARACTERS[avatar];
  const character = {
    skin: outfitColor(preset.skin ?? 0xe5aa75),
    hair: outfitColor(preset.hair),
    shirt: outfitColor(preset.shirt),
    pants: outfitColor(preset.pants),
    shorts: preset.shorts,
    longSleeves: preset.longSleeves
  };
  const context = canvas.getContext('2d');
  let request;
  let elapsed = 0;
  let previousTime;

  function draw(amount, returning = false) {
    context.clearRect(0, -offset, 152, frameHeight);
    const joints = interpolate(from.joints, to.joints, amount);
    drawPose(context, {
      ...from,
      joints,
      farLeg: interpolate(fromBack, toBack, amount),
      highlight: amount > .6 ? to.highlight : undefined,
      footLift: (to.footLift ?? 0) * amount
    }, character, avatar, -offset, frameHeight);
    if (amount > .28 && !(returning && overrideDirection)) {
      const arrow = returning ? [-direction[0], -direction[1]] : direction;
      drawCue(context, joints[cueJoint], arrow, -offset, frameHeight - offset, Boolean(to.highlight));
    }
    const instruction = amount <= .28 ? restText : returning
      ? 'Retour à la position de départ'
      : actionText;
    if (caption.textContent !== instruction) caption.textContent = instruction;
  }

  function stop() {
    if (request === undefined) return;
    cancelAnimationFrame(request);
    request = undefined;
    previousTime = undefined;
    play.textContent = 'Reprendre le mouvement';
  }

  function tick(now) {
    elapsed += previousTime === undefined ? 0 : Math.min(now - previousTime, 50);
    previousTime = now;
    const oneWay = key === 'landing' || key === 'direction';
    const cycle = elapsed % (oneWay ? 2300 : 3600);
    const progress = Math.max(0, Math.min(1, (cycle - 400) / 1100, oneWay ? 1 : (3500 - cycle) / 1100));
    draw(progress ** 2 * (3 - 2 * progress), !oneWay && cycle > 2400);
    request = requestAnimationFrame(tick);
  }

  if (context) {
    context.scale(3, 3);
    context.translate(0, offset);
    draw(0);
    play.onclick = () => {
      if (request !== undefined) {
        stop();
        return;
      }
      onPlay(stop);
      play.textContent = 'Mettre en pause';
      request = requestAnimationFrame(tick);
    };
  } else play.hidden = true;

  return figure;
}
