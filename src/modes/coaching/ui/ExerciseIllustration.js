import { getRunnerCharacter, RUNNER_CHARACTERS } from '../../runner/theme/wardrobe.js';
import { drawArrow, drawEquipmentBehind, drawEquipmentFront, drawExerciseFigure, drawPress, exerciseSurfaces, groundPose } from './ExerciseFigure.js';
import { drawExerciseModel } from './ExerciseModel.js';
import { getLegSide, LEG_NAMES } from '../../../features/imu/model/legSide.js';
import { demoDuration, exerciseMotion, sampleDemo, sampleExercisePose } from './ExerciseMotion.js';
import { getDojoAudio } from '../audio/DojoAudio.js';

// Side-view joint positions inside a 152 × 120 drawing. Each pair shows
// the start and end of the movement using the same viewpoint.
const standing = [[74, 15], [72, 32], [72, 63], [72, 86], [72, 107], [75, 49], [76, 64]];
const squat = [[86, 39], [80, 55], [63, 76], [93, 82], [72, 107], [99, 65], [105, 50]];
// Full squat: thighs close to parallel, arms forward for balance.
const deepSquat = [[91, 52], [80, 65], [60, 89], [90, 90], [72, 107], [96, 66], [111, 64]];
const shallowSquat = [[81, 26], [77, 42], [67, 68], [86, 86], [72, 107], [89, 49], [105, 47]];
const seated = [[59, 27], [59, 43], [60, 72], [85, 73], [85, 106], [67, 57], [75, 71]];
const flat = [[27, 96], [42, 102], [73, 103], [99, 104], [124, 106], [58, 104], [72, 106]];
const bent = [[27, 96], [42, 102], [73, 103], [96, 80], [117, 106], [58, 104], [72, 106]];
const prone = [[125, 94], [108, 101], [77, 103], [52, 104], [25, 106], [119, 106], [134, 107]];

const poses = {
  quadriceps: [
    { joints: flat, prop: 'mat', farLeg: [[91, 81], [108, 106]] },
    { joints: flat, prop: 'mat', farLeg: [[91, 81], [108, 106]], footLift: 1 }
  ],
  straightLeg: [
    { joints: flat, prop: 'mat', farLeg: [[91, 81], [108, 106]] },
    { joints: [...flat.slice(0, 3), [97, 86], [120, 71], ...flat.slice(5)], prop: 'mat', farLeg: [[91, 81], [108, 106]] }
  ],
  hamstringIso: [
    { joints: seated, prop: 'chair', farLeg: [[82, 77], [105, 100]] },
    { joints: seated, prop: 'chair', farLeg: [[82, 77], [105, 100]] }
  ],
  heelPress: [{ joints: bent, prop: 'mat' }, { joints: bent, prop: 'mat' }],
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
    { joints: [[27, 96], [42, 102], [75, 82], [99, 78], [117, 106], [58, 104], [73, 106]], prop: 'mat' }
  ],
  stepUp: [
    { joints: [[66, 15], [63, 32], [60, 64], [81, 73], [99, 83.5], [72, 47], [84, 48]], prop: 'step', farLeg: [[55, 85], [54, 107]] },
    { joints: [[104, -5], [102, 12], [101, 39], [99, 62], [99, 83.5], [105, 27], [106, 41]], prop: 'step', farLeg: [[108, 62], [108, 83.5]] }
  ],
  squat: [{ joints: standing }, { joints: deepSquat }],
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
    { joints: standing },
    { joints: shallowSquat }
  ],
  // Forward lunge: the back foot stays, the front leg steps and both knees bend.
  lunge: [
    { joints: [[52, 15], [50, 32], [50, 63], [50, 86], [50, 107], [53, 49], [54, 64]], farLeg: [[48, 86], [47, 107]] },
    { joints: [[73, 34], [71, 51], [70, 82], [86, 88], [96, 107], [74, 68], [78, 82]], farLeg: [[56, 101], [45, 106]] }
  ]
};

const oneLeg = 'Une jambe travaille';
const bothLegs = 'Les deux jambes ensemble';
const focusLabels = { quads: 'Avant de la cuisse', hamstrings: 'Arrière de la cuisse', hips: 'Fessiers et arrière des cuisses' };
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
  landing: [bothLegs, 'Debout, prêt à sauter', 'Saut, puis les deux jambes amortissent la réception', 2],
  lunge: [oneLeg, 'Debout, pieds sous les hanches', 'Grand pas en avant, les deux genoux fléchissent', 2]
};

// Static exercises: where the pressure goes. 'push' presses into the
// support, 'pull' draws the heel back against it.
const presses = {
  quadriceps: { joint: 3, direction: [0, 1], mode: 'push', reach: 4.6 },
  heelPress: { joint: 4, direction: [0, 1], mode: 'push', reach: 3.4, contactShift: -1.5 },
  hamstringIso: { joint: 4, direction: [-1, 0], mode: 'pull', reach: 3.6 }
};

// Everyday alternatives when the equipment is missing. The choice is shared
// by every demonstration of the same kind of equipment.
const equipmentKinds = {
  chair: { label: 'chaise', with: 'Équipement : une chaise stable, sans roulettes.',
    without: 'Sans chaise : assieds-toi au bord du lit, les pieds bien à plat.' },
  step: { label: 'step', with: 'Équipement : un step stable.',
    without: 'Sans step : utilise la première marche d’un escalier, une main sur la rampe.' },
  band: { label: 'élastique', with: 'Équipement : un élastique attaché à un point solide, au ras du sol (1), avec une boucle autour de la cheville (2).',
    without: 'Sans élastique : fais le mouvement au poids du corps, très lentement.' },
  weight: { label: 'haltères', with: 'Équipement : deux haltères légers.',
    without: 'Sans haltères : tiens deux bouteilles d’eau ou un sac à dos léger.' }
};
const equipmentChoice = {};

// The small demonstrations paint the dojo inside the drawing, so its floor
// always lines up with the mat and the feet, whatever the card size.
const dojo = new Image();
dojo.src = new URL('../../../../assets/coaching/art/training-dojo.webp', import.meta.url);
const dojoReady = dojo.decode().then(() => true, () => false);
const dojoScale = 160 / 941;
const wallBase = 652;
const floorLine = 99;

function drawDojo(context, top, height) {
  if (!dojo.naturalWidth) return;
  const width = dojo.naturalWidth * dojoScale;
  context.drawImage(dojo, 76 - width * .6, floorLine - wallBase * dojoScale, width, dojo.naturalHeight * dojoScale);
  const shade = context.createLinearGradient(0, top, 0, top + height);
  shade.addColorStop(0, '#0f151d55');
  shade.addColorStop(1, '#0f151d33');
  context.fillStyle = shade;
  context.fillRect(0, top, 152, height);
}
const clampUnit = value => Math.max(0, Math.min(1, value));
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

function drawPose(context, pose, character, avatar, top, height, view) {
  const { joints, prop } = pose;
  const ankle = joints[4];
  const resolution = pose.training ? 6 : 3;
  // The 3D set (mat, chair, step) sits behind the illustrated coach. The
  // elastic and the everyday alternatives are drawn by hand.
  const missing = pose.equipment === false && (prop === 'chair' || prop === 'step');
  const setPose = { ...pose, prop: prop === 'band' ? 'mat' : missing ? undefined : prop };
  const props = drawExerciseModel(context, setPose, avatar, top, height, view, resolution, 'props');
  if (props) {
    drawEquipmentBehind(context, pose);
    drawExerciseFigure(context, pose);
    drawPress(context, pose, presses[pose.key]);
    drawEquipmentFront(context, pose);
    return;
  }
  context.lineJoin = context.lineCap = 'round';
  if (pose.training) {
    context.fillStyle = '#0a14209c';
    context.beginPath();
    context.ellipse(76, 115, 65, 3.3, 0, 0, Math.PI * 2);
    context.fill();
  }
  if (!pose.training) stroke(context, [[14, 113], [138, 113]], 1, '#d4d8da');
  if (pose.training || prop === 'mat' || prop === 'band') {
    stroke(context, [[15, 113], [137, 113]], 4.5, '#263841');
    stroke(context, [[15, 111], [137, 111]], 1.5, '#78919b');
  }
  if (prop === 'chair' && pose.equipment !== false) stroke(context, [[47, 111], [47, 59], [47, 78], [76, 78], [76, 111]], 3, '#748493');
  if (prop === 'step' && pose.equipment !== false) {
    const face = context.createLinearGradient(0, 88, 0, 112);
    face.addColorStop(0, '#927a62');
    face.addColorStop(1, '#5b4940');
    context.fillStyle = '#382e2a';
    context.fillRect(91, 91, 41, 21);
    context.fillStyle = face;
    context.fillRect(88, 88, 39, 23);
    stroke(context, [[88, 88], [128, 88]], 1.9, '#c0a485');
    stroke(context, [[90, 97], [124, 97]], .6, '#6d5647');
    stroke(context, [[89, 104], [126, 104]], .6, '#675042');
    stroke(context, [[91, 108], [123, 108]], .5, '#ab8d73');
  }
  drawEquipmentBehind(context, pose);
  drawExerciseFigure(context, pose);
  drawPress(context, pose, presses[pose.key]);
  drawEquipmentFront(context, pose);
}

// Movement arrow, kept beside the body. A weight shift is shown on the floor.
function drawCue(context, [x, y], [dx, dy], top, bottom, onFloor) {
  const length = Math.hypot(dx, dy);
  if (!length) return;
  const ux = dx / length;
  const uy = dy / length;
  const offset = onFloor ? 0 : uy > 0 ? 21 : -21;
  const tipX = Math.max(14, Math.min(138, x + uy * offset + ux * 7));
  const tipY = onFloor ? Math.min(bottom - 3, y)
    : Math.max(top + 10, Math.min(bottom - 8, y - ux * offset + uy * 7));
  drawArrow(context, [tipX - ux * 13, tipY - uy * 13], [tipX, tipY], .95);
}

function characterColors(index) {
  const preset = RUNNER_CHARACTERS[index];
  return {
    skin: outfitColor(preset.skin ?? 0xe5aa75),
    hair: outfitColor(preset.hair),
    shirt: outfitColor(preset.shirt),
    pants: outfitColor(preset.pants),
    shorts: preset.shorts,
    longSleeves: preset.longSleeves
  };
}

// The coach wears the sensor on the leg chosen on the sensor screen. Facing +x,
// the leg seen in front is the left one; for the right leg the coach is mirrored.
export function createExerciseIllustration(key, onPlay, { training = false, meter = null } = {}) {
  const figure = document.createElement('figure');
  figure.className = 'coaching-exercise-illustration';
  const canvas = document.createElement('canvas');
  const resolution = training ? 6 : 3;
  canvas.width = 152 * resolution;
  canvas.setAttribute('aria-hidden', 'true');
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'coaching-demo-play';
  play.textContent = 'Lire le mouvement';
  // The painted athletes only exist in profile.
  const view = 'profile';
  const [from, to] = poses[key];
  const { focus, timing } = exerciseMotion[key];
  const floorExercise = from.prop === 'mat' || from.prop === 'band';
  const frameHeight = floorExercise ? (key === 'straightLeg' ? 86 : 76) : key === 'stepUp' ? 132 : 120;
  const offset = frameHeight - 120;
  canvas.height = frameHeight * resolution;
  const caption = document.createElement('figcaption');
  const timeline = document.createElement('input');
  timeline.className = 'coaching-exercise-timeline';
  timeline.type = 'range';
  timeline.min = '0';
  timeline.max = String(demoDuration(timing));
  timeline.value = '0';
  timeline.setAttribute('aria-label', 'Position dans la démonstration');
  const [stance, restText, actionText, cueJoint, overrideDirection] = movementCues[key];
  const stanceLabel = document.createElement('strong');
  stanceLabel.className = 'coaching-exercise-stance';
  const stanceText = side => `${stance} · ${focusLabels[focus]} · ${stance === oneLeg ? 'Jambe' : 'Capteur à'} ${LEG_NAMES[side]}`;
  const [startX, startY] = from.joints[cueJoint];
  const [endX, endY] = to.joints[cueJoint];
  const direction = overrideDirection ?? [endX - startX, endY - startY];
  figure.append(stanceLabel, canvas, caption, timeline, play);

  // With or without the equipment, and what to use instead.
  const kind = from.weight ? 'weight' : equipmentKinds[from.prop] ? from.prop : null;
  let equipmentNote;
  const equipmentButtons = [];
  // Always present so the cards keep their rows aligned.
  const equipmentBox = document.createElement('div');
  equipmentBox.className = 'coaching-equipment';
  figure.insertBefore(equipmentBox, canvas);
  const syncEquipment = () => {
    const equipped = equipmentChoice[kind] !== false;
    equipmentButtons.forEach(button => button.setAttribute('aria-pressed', String((button.dataset.with === 'true') === equipped)));
    equipmentNote.textContent = equipped ? equipmentKinds[kind].with : equipmentKinds[kind].without;
  };
  if (kind) {
    const toggle = document.createElement('div');
    toggle.className = 'coaching-exercise-views coaching-equipment-toggle';
    toggle.setAttribute('role', 'group');
    toggle.setAttribute('aria-label', 'Équipement');
    for (const equipped of [true, false]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'coaching-demo-play';
      button.dataset.with = String(equipped);
      button.textContent = `${equipped ? 'Avec' : 'Sans'} ${equipmentKinds[kind].label}`;
      button.onclick = () => {
        equipmentChoice[kind] = equipped;
        syncEquipment();
        draw(lastAmount, lastReturning, lastMeterLevel);
        // Space must keep driving the exercise, not this button.
        if (training) figure.closest('[tabindex]')?.focus({ preventScroll: true });
      };
      equipmentButtons.push(button);
      toggle.append(button);
    }
    equipmentNote = document.createElement('p');
    equipmentNote.className = 'coaching-equipment-note';
    equipmentBox.append(toggle, equipmentNote);
  }

  // A live gauge of how far the movement or contraction has gone.
  let meterFill;
  let meterGauge;
  let meterValue;
  if (meter) {
    const gauge = document.createElement('div');
    gauge.className = 'coaching-effort-meter';
    gauge.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = meter;
    const track = document.createElement('span');
    track.className = 'coaching-effort-track';
    meterFill = document.createElement('span');
    track.append(meterFill);
    meterValue = document.createElement('strong');
    meterValue.className = 'coaching-effort-value';
    gauge.append(label, track, meterValue);
    meterGauge = gauge;
    figure.append(gauge);
  }

  let avatar = getRunnerCharacter();
  let character = characterColors(avatar);
  const context = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let request;
  let effortRequest;
  let elapsed = 0;
  let previousTime;
  let previewEnd = false;
  let lastAmount = 0;
  let lastReturning = false;
  let lastMeterLevel = 0;

  function setMeterLevel(amount) {
    lastMeterLevel = amount;
    if (!meterFill) return;
    const level = clampUnit(amount);
    meterFill.style.setProperty('--level', level.toFixed(3));
    meterValue.textContent = `${Math.round(level * 100)} %`;
    meterGauge.classList.toggle('is-full', level > .97);
  }

  function draw(amount, returning = false, meterLevel = amount) {
    if (!context) return;
    // Écran d'entraînement : petit souffle quand le personnage repart
    // vers la position de départ (il se relève).
    if (training && returning && !lastReturning && amount > .4) getDojoAudio().breathe();
    lastAmount = amount;
    lastReturning = returning;
    if (avatar !== getRunnerCharacter()) {
      avatar = getRunnerCharacter();
      character = characterColors(avatar);
    }
    setMeterLevel(meterLevel);
    if (kind) syncEquipment();
    context.clearRect(0, -offset, 152, frameHeight);
    if (!training) drawDojo(context, -offset, frameHeight);
    const sampled = sampleExercisePose(key, from, to, amount);
    const pose = groundPose({
      ...from,
      training,
      joints: sampled.joints,
      farLeg: sampled.farLeg ?? from.farLeg ?? [sampled.joints[3], sampled.joints[4]],
      key,
      equipment: !kind || equipmentChoice[kind] !== false,
      weight: from.weight && (equipmentChoice.weight !== false || 'bottle'),
      focus,
      bilateral: stance === bothLegs,
      effort: key === 'eccentricCurl' ? .85 - .3 * amount : amount,
      footLift: (to.footLift ?? 0) * amount
    });
    const { joints } = pose;
    const side = getLegSide();
    const label = stanceText(side);
    if (stanceLabel.textContent !== label) stanceLabel.textContent = label;
    context.save();
    if (side === 'right') {
      context.translate(152, 0);
      context.scale(-1, 1);
    }
    drawPose(context, pose, character, avatar, -offset, frameHeight, view);
    if (!training && !presses[key] && amount > .28 && !(returning && overrideDirection)) {
      const arrow = returning ? [-direction[0], -direction[1]] : direction;
      const onFloor = Boolean(overrideDirection);
      const point = onFloor ? [joints[2][0], exerciseSurfaces(pose).floor + 4] : joints[cueJoint];
      drawCue(context, point, arrow, -offset, frameHeight - offset, onFloor);
    }
    context.restore();
    const instruction = amount <= .28 ? restText : returning
      ? 'Retour à la position de départ'
      : actionText;
    if (caption.textContent !== instruction) caption.textContent = instruction;
  }

  function stop() {
    cancelAnimationFrame(effortRequest);
    if (request === undefined) return;
    cancelAnimationFrame(request);
    request = undefined;
    previousTime = undefined;
    play.textContent = 'Reprendre le mouvement';
  }

  function tick(now) {
    elapsed += previousTime === undefined ? 0 : Math.min(now - previousTime, 80);
    previousTime = now;
    timeline.value = String(Math.round(elapsed));
    const { progress, returning, done } = sampleDemo(timing, elapsed);
    draw(progress, returning);
    if (done) {
      stop();
      elapsed = 0;
      play.textContent = 'Revoir le mouvement';
    } else {
      request = requestAnimationFrame(tick);
    }
  }

  function showEffort(target) {
    stop();
    elapsed = 0;
    timeline.value = '0';
    play.textContent = 'Lire le mouvement';
    if (reducedMotion.matches) {
      previewEnd = Boolean(target);
      draw(target);
      return;
    }

    const initial = lastAmount;
    const start = performance.now();
    function adjust(now) {
      const progress = Math.min(1, (now - start) / 240);
      draw(initial + (target - initial) * (1 - (1 - progress) ** 3));
      if (progress < 1) effortRequest = requestAnimationFrame(adjust);
    }
    effortRequest = requestAnimationFrame(adjust);
  }

  if (context) {
    context.scale(resolution, resolution);
    context.translate(0, offset);
    draw(0);
    if (!training) dojoReady.then(ready => { if (ready) draw(lastAmount, lastReturning); });
    timeline.oninput = () => {
      stop();
      onPlay(stop);
      elapsed = Number(timeline.value);
      const { progress, returning, done } = sampleDemo(timing, elapsed);
      draw(progress, returning);
      if (done) elapsed = 0;
      play.textContent = done ? 'Revoir le mouvement' : 'Reprendre le mouvement';
    };
    play.onclick = () => {
      cancelAnimationFrame(effortRequest);
      if (request !== undefined) {
        stop();
        return;
      }
      if (reducedMotion.matches) {
        onPlay(stop);
        previewEnd = !previewEnd;
        timeline.value = previewEnd ? String(demoDuration(timing) - timing[1] - timing[2]) : '0';
        draw(Number(previewEnd));
        play.textContent = previewEnd ? 'Voir le départ' : 'Voir la position finale';
        return;
      }
      onPlay(stop);
      play.textContent = 'Mettre en pause';
      request = requestAnimationFrame(tick);
    };
  } else play.hidden = timeline.hidden = true;

  const refresh = () => draw(lastAmount, lastReturning, lastMeterLevel);
  return { figure, draw, refresh, setMeterLevel, showEffort, stop, play, timeline };
}
