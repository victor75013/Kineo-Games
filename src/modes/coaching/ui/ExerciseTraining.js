import { createExerciseIllustration } from './ExerciseIllustration.js';

const staticExercises = new Set(['quadriceps', 'hamstringIso', 'heelPress']);
const dot = (a, b) => a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z;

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
  let previousAmount;
  let lastFrame;
  let onBack;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function showAmount(amount) {
    if (previousAmount !== undefined && Math.abs(amount - previousAmount) < .003) return;
    illustration.draw(amount);
    previousAmount = amount;
  }

  function followSensor(now) {
    if (!dialog.open || !to) return;
    const sample = getOrientation();
    const message = sample ? 'Suivi du capteur actif' : 'Signal du capteur interrompu. Recalibre si le capteur a été déplacé.';
    if (status.textContent !== message) status.textContent = message;
    if (sample) {
      // Align quaternion signs, then project onto the start-to-end orientation change.
      const sign = dot(from, sample) < 0 ? -1 : 1;
      const amount = sign * (dot(sample, to) - dot(sample, from)) / (2 * (1 - dot(from, to))) + .5;
      const target = Math.min(1, Math.max(0, amount));
      const elapsed = lastFrame === undefined ? 0 : Math.min(now - lastFrame, 50);
      const blend = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 55);
      const current = previousAmount ?? target;
      const difference = target - current;
      showAmount(Math.abs(difference) < .02 ? target : current + difference * blend);
    }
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
    calibrate.textContent = 'Recalibrer';
    lastFrame = undefined;
    request = requestAnimationFrame(followSensor);
  };

  contract.onclick = () => {
    const pressed = contract.getAttribute('aria-pressed') !== 'true';
    contract.setAttribute('aria-pressed', String(pressed));
    illustration.showEffort(Number(pressed));
  };

  function hide() {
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
      contract.hidden = !isStatic;
      contract.setAttribute('aria-pressed', 'false');
      guided.hidden = !exercise.isometric;
      guided.onclick = onGuided;
      status.textContent = isStatic
        ? 'Utilise le bouton pour visualiser la contraction. L’IMU mesure les changements d’orientation.'
        : 'Fixe le capteur sur le segment qui bouge, puis enregistre la position de départ.';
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
