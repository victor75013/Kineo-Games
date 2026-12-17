import { createExerciseIllustration } from './ExerciseIllustration.js';
import { createDojoCat } from './DojoCat.js';
import { EXERCISE_GUIDES } from '../texts/exerciseGuides.js';
import { confirmEmgRelease, emgEffort, getEmgActivationAdc } from '../../../features/emg/EmgEffort.js';

const staticExercises = new Set(['quadriceps', 'hamstringIso', 'heelPress']);
const isStaticExercise = key => staticExercises.has(key);
const dot = (a, b) => a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z;
const clamp = value => Math.max(0, Math.min(1, value));
const routeTolerance = Math.cos(12 * Math.PI / 360);

// Repetitions require an activation, a configurable hold and a release.
const repsRange = [3, 15];
const holdRange = [1, 5];
const high = .8;
const low = .2;
const emgRecoveryMs = 2000;
const emgPoseDurationMs = 300;
const emgSquatPoseDurationMs = 900;

function storedSetting(key, [min, max], fallback) {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
  } catch {
    return fallback;
  }
}

function storeSetting(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // Private browsing: the setting only lasts for this visit.
  }
}

// Scrolling wheel like a phone timer: the centred number is the value. Also a
// spinbutton for the keyboard (arrows, Page Up/Down, Home/End).
function createWheel({ label, unit, range: [min, max], value, onChange }) {
  const wrap = document.createElement('div');
  wrap.className = 'coaching-wheel';
  const id = `coaching-wheel-${label.toLowerCase().replace(/[^a-z]+/g, '')}`;
  wrap.innerHTML = `<span class="coaching-wheel-label" id="${id}">${label}</span>
    <div class="coaching-wheel-window">
      <div class="coaching-wheel-list" role="spinbutton" tabindex="0" aria-labelledby="${id}"
        aria-valuemin="${min}" aria-valuemax="${max}"></div>
      <span class="coaching-wheel-unit" aria-hidden="true">${unit}</span>
    </div>`;
  const list = wrap.querySelector('.coaching-wheel-list');
  const items = [];
  for (let n = min; n <= max; n++) {
    const item = document.createElement('span');
    item.className = 'coaching-wheel-item';
    item.textContent = String(n);
    item.addEventListener('click', () => set(n, true));
    items.push(item);
  }
  list.append(...items);
  let current = value;
  let settle;
  let frame;

  const itemHeight = () => items[0].offsetHeight || 1;
  function mark(index) {
    items.forEach((item, i) => item.classList.toggle('is-selected', i === index));
  }
  function set(n, smooth) {
    n = Math.max(min, Math.min(max, n));
    list.scrollTo({ top: (n - min) * itemHeight(), behavior: smooth ? 'smooth' : 'instant' });
    commit(n);
  }
  function commit(n) {
    mark(n - min);
    list.setAttribute('aria-valuenow', String(n));
    list.setAttribute('aria-valuetext', `${n} ${unit}`);
    if (n === current) return;
    current = n;
    onChange(n);
  }
  list.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => mark(Math.round(list.scrollTop / itemHeight())));
    clearTimeout(settle);
    settle = setTimeout(() => commit(min + Math.round(list.scrollTop / itemHeight())), 120);
  }, { passive: true });
  list.addEventListener('keydown', event => {
    const steps = { ArrowUp: -1, ArrowDown: 1, PageUp: -3, PageDown: 3 };
    let next;
    if (event.key in steps) next = current + steps[event.key];
    else if (event.key === 'Home') next = min;
    else if (event.key === 'End') next = max;
    else return;
    event.preventDefault();
    set(next, true);
  });
  commit(current);
  return {
    element: wrap,
    // The list only has a size once visible: realign it when the menu opens.
    sync() {
      list.scrollTop = (current - min) * itemHeight();
      mark(current - min);
    }
  };
}

export function createExerciseTraining(getOrientation, emgConnection) {
  const dialog = document.getElementById('coaching-training-dialog');
  const title = document.getElementById('coaching-training-title');
  const stage = document.getElementById('coaching-training-stage');
  const setup = document.getElementById('coaching-training-setup');
  const calibrate = document.getElementById('coaching-training-calibrate');
  const emgButton = document.getElementById('coaching-training-emg');
  const emgStatus = document.getElementById('coaching-training-emg-status');
  const actions = calibrate.parentElement;
  const contract = document.getElementById('coaching-training-contract');
  const back = document.getElementById('coaching-training-back');
  // During an exercise the cat keeps to the right of the dojo, away from the
  // mat, the chair and the step.
  const cat = createDojoCat(stage, { focus: [.56, .64], range: [1120, 1440] });
  let illustration;
  let request;
  let from;
  let to;
  let arcAngle;
  let arcTangent;
  let previousAmount;
  let lastFrame;
  let onBack;
  let onChooseAnother;
  let spaceHeld = false;
  let currentKey;
  let emgState;
  let targetReps = storedSetting('kineo.coaching.reps', repsRange, 12);
  let holdSeconds = storedSetting('kineo.coaching.hold', holdRange, 3);
  const holdTime = () => holdSeconds * 1000;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Projects the measured orientation onto the calibrated arc, preserving its
  // direction. Quaternions q and -q represent the same orientation.
  function sensorAmount(sample) {
    const onStart = dot(from, sample);
    const sign = onStart < 0 ? -1 : 1;
    const onTangent = sign * dot(arcTangent, sample);
    const along = Math.atan2(onTangent, Math.abs(onStart));
    const maxOffset = Math.min(arcAngle * .25, 6 * Math.PI / 180);
    const onRoute = Math.hypot(onStart, onTangent) >= routeTolerance
      && along >= -maxOffset && along <= arcAngle + maxOffset;
    return { amount: along / arcAngle, onRoute };
  }

  function calibrateEnd(sample) {
    const similarity = dot(from, sample);
    if (Math.abs(similarity) > Math.cos(5 * Math.PI / 360)) return false;
    to = similarity < 0 ? { w: -sample.w, x: -sample.x, y: -sample.y, z: -sample.z } : sample;
    const cosine = clamp(Math.abs(similarity));
    arcAngle = Math.acos(cosine);
    const sine = Math.sin(arcAngle);
    arcTangent = {
      w: (to.w - cosine * from.w) / sine,
      x: (to.x - cosine * from.x) / sine,
      y: (to.y - cosine * from.y) / sine,
      z: (to.z - cosine * from.z) / sine
    };
    return true;
  }

  // ---------- Full-screen workout ----------
  const hud = document.createElement('div');
  hud.className = 'coaching-workout-hud';
  hud.innerHTML = `
    <button type="button" class="coaching-workout-exit">Quitter l’exercice</button>
    <div class="coaching-workout-count" aria-live="polite">
      <strong>0</strong><span></span><small>répétitions</small>
    </div>
    <div class="coaching-workout-cue">
      <p class="coaching-workout-phase" aria-live="assertive"></p>
      <div class="coaching-workout-hold" hidden><span></span></div>
      <p class="coaching-workout-hint"></p>
      <div class="coaching-workout-buttons">
        <button type="button" class="coaching-workout-action" hidden></button>
        <button type="button" class="coaching-workout-new" hidden>Choisir un nouvel exercice</button>
      </div>
    </div>`;
  const hudCount = hud.querySelector('.coaching-workout-count strong');
  const hudTotal = hud.querySelector('.coaching-workout-count span');
  const hudPhase = hud.querySelector('.coaching-workout-phase');
  const hudHold = hud.querySelector('.coaching-workout-hold');
  const hudHoldFill = hudHold.querySelector('span');
  const hudHint = hud.querySelector('.coaching-workout-hint');
  const hudAction = hud.querySelector('.coaching-workout-action');
  const hudNew = hud.querySelector('.coaching-workout-new');
  let workout = null;
  let pointerHeld = false;

  const seconds = n => `${n} seconde${n > 1 ? 's' : ''}`;

  // Settings under the menu buttons: number of repetitions and hold time.
  const settings = document.createElement('div');
  settings.className = 'coaching-training-settings';
  const wheels = [
    createWheel({ label: 'Répétitions', unit: 'rép.', range: repsRange, value: targetReps, onChange(n) {
      targetReps = n;
      storeSetting('kineo.coaching.reps', n);
    } }),
    createWheel({ label: 'Maintien', unit: 's', range: holdRange, value: holdSeconds, onChange(n) {
      holdSeconds = n;
      storeSetting('kineo.coaching.hold', n);
    } })
  ];
  settings.append(...wheels.map(wheel => wheel.element));
  actions.after(settings);

  function setText(element, text) {
    if (element && element.textContent !== text) element.textContent = text;
  }

  function renderEmgSetup() {
    const connected = emgConnection.isConnected();
    const busy = emgState === 'connecting' || emgState === 'disconnecting';
    emgButton.disabled = !emgConnection.isSupported || busy || emgState === 'emg-unavailable';
    setText(emgButton, connected ? 'Calibrer et démarrer avec l’EMG' : 'Connecter le capteur EMG');
    let message = 'Connecte la Nano KINEO_SENSOR en Bluetooth pour démarrer avec le capteur EMG.';
    if (!emgConnection.isSupported) message = 'Connexion Bluetooth disponible dans Chrome ou Edge depuis localhost.';
    else if (connected) {
      const threshold = getEmgActivationAdc(currentKey).toLocaleString('fr-FR');
      message = `EMG connecté. Seuil de cet exercice : ${threshold} ADC. Relâche le muscle pour la calibration.`;
    }
    else if (busy) message = 'Connexion Bluetooth en cours…';
    else if (emgState === 'unavailable') message = 'Connexion Bluetooth impossible. Vérifie que la Nano est allumée.';
    else if (emgState === 'cancelled') message = 'Sélection annulée. Choisis KINEO_SENSOR pour continuer.';
    else if (emgState === 'disconnected') message = 'Connexion interrompue. Reconnecte la Nano.';
    else if (emgState === 'emg-unavailable') message = 'Flux EMG indisponible. Vérifie le sketch combiné, puis reconnecte la Nano depuis Test EMG.';
    setText(emgStatus, message);
  }
  emgConnection.subscribe(state => {
    emgState = state;
    renderEmgSetup();
  });

  function renderWorkout(now, problem) {
    const { stage: step, phase, reps: count, sensor, isStatic } = workout;
    hud.dataset.phase = step === 'count' ? phase : step;
    setText(hudCount, String(count));
    const press = sensor ? '' : isStatic ? ' Maintiens Espace (ou appuie sur l’image) pour contracter.'
      : ' Maintiens Espace (ou appuie sur l’image) pour faire le mouvement.';
    let title;
    let hint;
    let action = '';
    if (step === 'start') {
      title = sensor === 'emg' ? 'Muscle au repos' : 'Position de départ';
      hint = workout.calibrationHint || (sensor === 'emg'
        ? 'Relâche le muscle une seconde, puis valide le repos (ou Espace).'
        : 'Installe-toi au départ du mouvement, puis valide (ou Espace).');
      action = sensor === 'emg' ? 'Valider le repos' : 'Valider le départ';
    } else if (step === 'end') {
      title = 'Position finale';
      hint = workout.calibrationHint || 'Va au bout du mouvement que tu peux faire, puis valide (ou Espace).';
      action = 'Valider la position finale';
    } else if (step === 'done') {
      title = 'Série terminée !';
      hint = `Bravo, ${targetReps} répétitions. Souffle un peu avant la suivante.`;
      action = 'Recommencer une série';
    } else if (now < workout.nextRepAt) {
      title = 'Pause entre les répétitions';
      hint = problem || 'Relâche le muscle avant la prochaine contraction.';
    } else if (phase === 'ready') {
      title = 'Relâche le muscle';
      hint = problem || 'Reviens au repos pour commencer.';
    } else if (phase === 'move') {
      title = isStatic || sensor === 'emg' ? 'Contracte' : 'Fais le mouvement';
      hint = problem || (workout.slipped ? `Trop tôt. Recommence et tiens ${seconds(holdSeconds)}.` : press.trim());
    } else if (phase === 'hold') {
      title = 'Maintiens';
      const left = Math.max(0, holdTime() - (now - workout.holdStart)) / 1000;
      hint = problem || `Tiens encore ${left.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
    } else {
      title = 'Relâche';
      hint = problem || (sensor === 'emg' ? 'Relâche brièvement pour compter la répétition.'
        : sensor ? 'Reviens à la position de départ pour compter la répétition.'
        : 'Lâche Espace : reviens à la position de départ pour compter la répétition.');
    }
    setText(hudPhase, title);
    setText(hudHint, hint);
    hudHint.hidden = !hint;
    hudHold.hidden = !(step === 'count' && phase === 'hold');
    if (!hudHold.hidden) hudHoldFill.style.width = `${Math.min(1, (now - workout.holdStart) / holdTime()) * 100}%`;
    hudAction.hidden = !action;
    hudNew.hidden = step !== 'done';
    setText(hudAction, action);
  }

  function advance(now, amount) {
    const emg = workout.sensor === 'emg';
    if (now < workout.nextRepAt) return;
    const released = amount < low;
    const confirmRelease = () => emg ? confirmEmgRelease(workout, released, now) : released;
    if (workout.phase === 'recovery') {
      workout.phase = released ? 'move' : 'ready';
    } else if (workout.phase === 'ready' && confirmRelease()) {
      workout.phase = 'move';
    } else if (workout.phase === 'move' && amount >= high) {
      workout.phase = workout.isStatic ? 'hold' : 'release';
      if (workout.isStatic) workout.holdStart = now;
      else if (emg) workout.finishOutwardPose = true;
      workout.slipped = false;
    } else if (workout.phase === 'hold') {
      if (amount < high) {
        workout.phase = 'move';
        workout.slipped = true;
      } else if (now - workout.holdStart >= holdTime()) {
        workout.phase = 'release';
      }
    } else if (workout.phase === 'release' && confirmRelease()) {
      workout.reps++;
      hud.classList.remove('is-counted');
      void hud.offsetWidth;
      hud.classList.add('is-counted');
      if (workout.reps >= targetReps) workout.stage = 'done';
      else if (emg) {
        workout.nextRepAt = now + emgRecoveryMs;
        workout.phase = 'recovery';
      } else workout.phase = 'move';
    }
  }

  function workoutFrame(now) {
    if (!workout || !dialog.open) return;
    const frameGap = lastFrame === undefined ? 0 : now - lastFrame;
    const elapsed = Math.min(frameGap, 250);
    lastFrame = now;
    let amount = workout.amount;
    let problem = '';
    if (workout.stage === 'count' || workout.stage === 'done') {
      if (workout.sensor === 'emg') {
        const signal = emgConnection.getSignal(now);
        if (!signal) {
          amount = 0;
          problem = 'Signal EMG interrompu. Vérifie la connexion de l’Arduino.';
        } else {
          amount = emgEffort(signal.emg, workout.activationAdc);
        }
      } else if (workout.sensor === 'imu') {
        const sample = getOrientation();
        if (!sample) problem = 'Signal du capteur interrompu.';
        else {
          const measured = sensorAmount(sample);
          if (!measured.onRoute) problem = 'Hors du mouvement enregistré : reviens dans l’axe.';
          else {
            const blend = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 55);
            amount += (clamp(measured.amount) - amount) * blend;
          }
        }
      } else {
        // Without a sensor, Space drives the movement at a steady pace.
        const target = spaceHeld || pointerHeld ? 1 : 0;
        const speed = elapsed / (target ? 900 : 650);
        amount = target > amount ? Math.min(target, amount + speed) : Math.max(target, amount - speed);
      }
    }
    workout.amount = amount;
    if (workout.stage === 'count') {
      if (workout.sensor === 'emg' && (problem || frameGap > 250)) {
        workout.phase = 'ready';
        workout.thresholdSince = undefined;
        workout.finishOutwardPose = false;
      } else advance(now, amount);
    }
    let poseAmount = amount;
    let returning = workout.phase === 'release';
    if (workout.sensor === 'emg') {
      // Only a confirmed contraction moves the character. The gauge stays live.
      const active = workout.phase === 'hold' || (!workout.isStatic && workout.phase === 'release' && amount === 1);
      const target = Number(workout.finishOutwardPose || (workout.stage === 'count' && active));
      const pose = workout.poseAmount;
      const duration = currentKey === 'squat' ? emgSquatPoseDurationMs : emgPoseDurationMs;
      const step = reducedMotion.matches ? 1 : elapsed / duration;
      poseAmount = target > pose ? Math.min(target, pose + step) : Math.max(target, pose - step);
      if (poseAmount === 1) workout.finishOutwardPose = false;
      workout.poseAmount = poseAmount;
      returning = target === 0;
    }
    if (previousAmount === undefined || Math.abs(poseAmount - previousAmount) >= .003
      || (poseAmount === 0 && previousAmount !== 0)) {
      illustration.draw(poseAmount, returning, amount);
      previousAmount = poseAmount;
    } else if (workout.sensor === 'emg') {
      illustration.setMeterLevel(amount);
    }
    renderWorkout(now, problem);
    request = requestAnimationFrame(workoutFrame);
  }

  function startWorkout(sensor) {
    illustration.stop();
    cancelAnimationFrame(request);
    const isStatic = isStaticExercise(currentKey);
    from = to = undefined;
    hudTotal.textContent = `/ ${targetReps}`;
    workout = {
      stage: sensor ? 'start' : 'count',
      sensor,
      isStatic,
      activationAdc: getEmgActivationAdc(currentKey),
      amount: 0,
      poseAmount: 0,
      phase: 'move',
      reps: 0,
      slipped: false
    };
    const meterLabel = illustration.figure.querySelector('.coaching-effort-meter > span');
    setText(meterLabel, sensor === 'emg' || isStatic ? 'Contraction' : 'Amplitude');
    for (const mark of illustration.figure.querySelectorAll('.coaching-effort-threshold')) mark.hidden = sensor === 'emg';
    spaceHeld = pointerHeld = false;
    dialog.classList.add('is-workout');
    stage.append(hud);
    illustration.draw(0);
    previousAmount = 0;
    lastFrame = undefined;
    stage.focus({ preventScroll: true });
    request = requestAnimationFrame(workoutFrame);
  }

  function exitWorkout() {
    if (!workout) return;
    const startButton = workout.sensor === 'emg' ? emgButton : calibrate;
    workout = null;
    spaceHeld = pointerHeld = false;
    cancelAnimationFrame(request);
    from = to = undefined;
    dialog.classList.remove('is-workout');
    hud.remove();
    setText(illustration.figure.querySelector('.coaching-effort-meter > span'), isStaticExercise(currentKey) ? 'Contraction' : 'Amplitude');
    for (const mark of illustration.figure.querySelectorAll('.coaching-effort-threshold')) mark.hidden = false;
    illustration.draw(0);
    previousAmount = 0;
    startButton.focus({ preventScroll: true });
  }

  function validateStep() {
    if (!workout) return;
    if (workout.stage === 'done') {
      Object.assign(workout, { stage: 'count', phase: workout.sensor === 'emg' ? 'ready' : 'move', reps: 0, amount: 0, slipped: false });
      return;
    }
    workout.calibrationHint = '';
    if (workout.sensor === 'emg') {
      const signal = emgConnection.getSignal(performance.now(), { calibration: true });
      if (!signal) {
        workout.calibrationHint = 'Mesure EMG incomplète. Garde la position une seconde et vérifie que le signal arrive.';
      } else if (emgEffort(signal.peak, workout.activationAdc)) {
        workout.calibrationHint = `Le signal dépasse ${workout.activationAdc.toLocaleString('fr-FR')} ADC au repos. Relâche le muscle et réessaie.`;
      } else {
        workout.stage = 'count';
      }
      return;
    }
    const sample = getOrientation();
    if (!sample) {
      workout.calibrationHint = 'Aucune mesure reçue : vérifie que le capteur transmet.';
      return;
    }
    if (workout.stage === 'start') {
      from = sample;
      workout.stage = 'end';
    } else if (workout.stage === 'end') {
      if (calibrateEnd(sample)) workout.stage = 'count';
      else workout.calibrationHint = 'Les deux positions sont trop proches : va plus loin dans le mouvement.';
    }
  }

  hud.querySelector('.coaching-workout-exit').onclick = exitWorkout;
  hudNew.onclick = () => {
    hide();
    onChooseAnother();
  };
  hudAction.onclick = () => {
    validateStep();
    stage.focus({ preventScroll: true });
  };
  stage.addEventListener('pointerdown', event => {
    if (!workout || workout.sensor || event.target.closest('button')) return;
    pointerHeld = true;
  });
  window.addEventListener('pointerup', () => { pointerHeld = false; });
  window.addEventListener('pointercancel', () => { pointerHeld = false; });

  calibrate.onclick = () => startWorkout(!isStaticExercise(currentKey) && getOrientation() ? 'imu' : null);
  emgButton.onclick = () => {
    if (emgConnection.isConnected()) startWorkout('emg');
    else void emgConnection.connect();
  };

  function simulate(pressed) {
    contract.setAttribute('aria-pressed', String(pressed));
    illustration.showEffort(Number(pressed));
  }

  contract.onclick = () => {
    if (!workout) simulate(contract.getAttribute('aria-pressed') !== 'true');
  };

  dialog.addEventListener('keydown', event => {
    if (event.code !== 'Space' || !dialog.open) return;
    if (workout) {
      if (event.target.closest('button')) return;
      event.preventDefault();
      if (event.repeat) return;
      if (workout.stage !== 'count') validateStep();
      else if (!workout.sensor) spaceHeld = true;
      return;
    }
    if (event.target !== contract && event.target.closest('button, input, [role="spinbutton"]')) return;
    event.preventDefault();
    if (event.repeat || spaceHeld) return;
    spaceHeld = true;
    simulate(true);
  });

  function releaseSpace() {
    if (!spaceHeld) return;
    spaceHeld = false;
    if (dialog.open && !workout) simulate(false);
  }

  window.addEventListener('keyup', event => {
    if (event.code !== 'Space' || !spaceHeld) return;
    event.preventDefault();
    releaseSpace();
  });
  window.addEventListener('blur', releaseSpace);

  function hide() {
    if (workout) {
      workout = null;
      dialog.classList.remove('is-workout');
      hud.remove();
    }
    spaceHeld = false;
    cancelAnimationFrame(request);
    illustration?.stop();
    if (dialog.open) dialog.close();
  }

  back.onclick = () => {
    hide();
    onBack();
  };
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    // Escape leaves the workout first, then the training screen.
    if (workout) exitWorkout();
    else back.click();
  });

  return {
    show(exercise, returnToExercises, chooseAnother = returnToExercises) {
      const isStatic = isStaticExercise(exercise.illustration);
      wheels[1].element.hidden = !isStatic;
      from = to = previousAmount = undefined;
      currentKey = exercise.illustration;
      onBack = returnToExercises;
      onChooseAnother = chooseAnother;
      title.textContent = exercise.name;
      calibrate.hidden = false;
      calibrate.textContent = isStatic ? 'Démarrer en simulation' : 'Démarrer sans EMG';
      // Un seul bouton pour voir le mouvement : « Lire le mouvement ».
      // Espace (ou un appui sur l'image) simule toujours la contraction.
      contract.hidden = true;
      contract.disabled = false;
      contract.setAttribute('aria-pressed', 'false');
      setup.textContent = EXERCISE_GUIDES[currentKey].setup;
      emgButton.hidden = emgStatus.hidden = false;
      renderEmgSetup();
      illustration?.play.remove();
      illustration = createExerciseIllustration(exercise.illustration, () => {
        spaceHeld = false;
        contract.setAttribute('aria-pressed', 'false');
      }, { training: true, meter: exercise.showEffortMeter ? (isStatic ? 'Contraction' : 'Amplitude') : null });
      // Thresholds of a repetition on the gauge: 80 % to hold, 20 % to release.
      const track = illustration.figure.querySelector('.coaching-effort-track');
      for (const level of [high, low]) {
        const mark = document.createElement('i');
        mark.className = 'coaching-effort-threshold';
        mark.style.bottom = `${level * 100}%`;
        track?.append(mark);
      }
      actions.prepend(illustration.play);
      stage.replaceChildren(illustration.figure);
      cat.attach();
      dialog.showModal();
      wheels.forEach(wheel => wheel.sync());
      stage.focus({ preventScroll: true });
    },
    hide
  };
}
