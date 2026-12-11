import { createExerciseIllustration } from './ExerciseIllustration.js';

const staticExercises = new Set(['quadriceps', 'hamstringIso', 'heelPress']);
const dot = (a, b) => a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z;
const clamp = value => Math.max(0, Math.min(1, value));
const routeTolerance = Math.cos(12 * Math.PI / 360);

export function createExerciseTraining(getOrientation) {
  const dialog = document.getElementById('coaching-training-dialog');
  const title = document.getElementById('coaching-training-title');
  const stage = document.getElementById('coaching-training-stage');
  const status = document.getElementById('coaching-training-status');
  const calibrate = document.getElementById('coaching-training-calibrate');
  const actions = calibrate.parentElement;
  const contract = document.getElementById('coaching-training-contract');
  const guided = document.getElementById('coaching-isometric-start');
  const back = document.getElementById('coaching-training-back');
  let illustration;
  let request;
  let from;
  let to;
  let arcAngle;
  let arcTangent;
  let phase;
  let reps;
  let previousAmount;
  let lastFrame;
  let onBack;
  let spaceHeld = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function showAmount(amount) {
    if (previousAmount !== undefined && Math.abs(amount - previousAmount) < .003) return;
    illustration.draw(amount, phase === 'return');
    previousAmount = amount;
  }

  function followSensor(now) {
    if (!dialog.open || !to) return;
    const sample = getOrientation();
    let instruction;
    if (!sample) {
      phase = 'start';
      instruction = 'Signal interrompu. Reviens au départ quand le capteur transmet à nouveau.';
    } else {
      // Project the measured orientation onto the calibrated arc, preserving its direction.
      // Quaternions q and -q represent the same orientation.
      const onStart = dot(from, sample);
      const sign = onStart < 0 ? -1 : 1;
      const onTangent = sign * dot(arcTangent, sample);
      const along = Math.atan2(onTangent, Math.abs(onStart));
      const amount = along / arcAngle;
      const maxOffset = Math.min(arcAngle * .25, 6 * Math.PI / 180);
      const onRoute = Math.hypot(onStart, onTangent) >= routeTolerance
        && along >= -maxOffset && along <= arcAngle + maxOffset;
      if (!onRoute) {
        phase = 'start';
        instruction = 'Hors du mouvement calibré. Reviens à la position de départ.';
      } else {
        if (phase === 'return' && amount <= .1) {
          reps++;
          phase = 'out';
        } else if (phase === 'start' && amount <= .1) {
          phase = 'out';
        } else if (phase === 'out' && amount >= .9) {
          phase = 'return';
        }
        instruction = phase === 'start' ? 'Reviens à la position de départ.'
          : phase === 'out' ? 'Va jusqu’à la position finale.'
          : 'Effectue le retour jusqu’à la position de départ.';

        const target = clamp(amount);
        const elapsed = lastFrame === undefined ? 0 : Math.min(now - lastFrame, 50);
        const blend = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 55);
        const current = previousAmount ?? target;
        const difference = target - current;
        showAmount(Math.abs(difference) < .02 ? target : current + difference * blend);
      }
    }
    const message = `Répétitions complètes : ${reps}. ${instruction}`;
    if (status.textContent !== message) status.textContent = message;
    lastFrame = now;
    request = requestAnimationFrame(followSensor);
  }

  calibrate.onclick = () => {
    const sample = getOrientation();
    if (!sample) {
      status.textContent = 'Aucune mesure reçue. Connecte le capteur depuis l’accueil et vérifie qu’il transmet.';
      return;
    }
    illustration.stop();
    cancelAnimationFrame(request);
    if (!from || to) {
      from = sample;
      to = null;
      spaceHeld = false;
      contract.disabled = true;
      contract.setAttribute('aria-pressed', 'false');
      illustration.play.hidden = true;
      illustration.draw(1);
      previousAmount = 1;
      status.textContent = 'Fais le mouvement jusqu’à la position finale que tu peux atteindre, puis enregistre-la.';
      calibrate.textContent = 'Enregistrer la position finale';
      return;
    }

    const similarity = dot(from, sample);
    if (Math.abs(similarity) > Math.cos(5 * Math.PI / 360)) {
      status.textContent = 'Les deux positions sont trop proches pour activer le suivi. Enregistre une position finale distincte ou reviens à la liste pour revoir l’exemple.';
      return;
    }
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
    phase = 'start';
    reps = 0;
    calibrate.textContent = 'Recalibrer';
    lastFrame = undefined;
    request = requestAnimationFrame(followSensor);
  };

  function simulate(pressed) {
    contract.setAttribute('aria-pressed', String(pressed));
    illustration.showEffort(Number(pressed));
  }

  contract.onclick = () => {
    if (!from) simulate(contract.getAttribute('aria-pressed') !== 'true');
  };

  dialog.addEventListener('keydown', event => {
    if (event.code !== 'Space' || !dialog.open || from) return;
    event.preventDefault();
    if (event.repeat || spaceHeld) return;
    spaceHeld = true;
    simulate(true);
  });

  function releaseSpace() {
    if (!spaceHeld) return;
    spaceHeld = false;
    if (dialog.open && !from) simulate(false);
  }

  window.addEventListener('keyup', event => {
    if (event.code !== 'Space' || !spaceHeld) return;
    event.preventDefault();
    releaseSpace();
  });
  window.addEventListener('blur', releaseSpace);

  function hide() {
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
    back.click();
  });

  return {
    show(exercise, returnToExercises, onGuided) {
      const isStatic = staticExercises.has(exercise.illustration);
      from = to = previousAmount = undefined;
      onBack = returnToExercises;
      title.textContent = exercise.name;
      calibrate.hidden = isStatic;
      calibrate.textContent = 'Enregistrer le départ';
      contract.hidden = false;
      contract.disabled = false;
      contract.textContent = isStatic ? 'Simuler la contraction' : 'Simuler le mouvement';
      contract.setAttribute('aria-pressed', 'false');
      guided.hidden = !exercise.isometric;
      guided.onclick = onGuided;
      status.textContent = isStatic
        ? 'Maintiens Espace pour contracter, puis relâche pour revenir au repos.'
        : 'Maintiens Espace pour tester le mouvement sans capteur. Pour utiliser le capteur, enregistre la position de départ.';
      illustration?.play.remove();
      illustration = createExerciseIllustration(exercise.illustration, () => {
        contract.setAttribute('aria-pressed', 'false');
      }, { training: true });
      actions.prepend(illustration.play);
      stage.replaceChildren(illustration.figure);
      dialog.showModal();
      back.focus();
    },
    hide
  };
}
