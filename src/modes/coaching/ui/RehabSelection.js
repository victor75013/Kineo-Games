import { REHAB_PHASES } from '../texts/rehabPhases.js';
import { createExerciseIllustration } from './ExerciseIllustration.js';
import { createExerciseTraining } from './ExerciseTraining.js';

export function createRehabSelection(getOrientation, emgConnection) {
  const muscleDialog = document.getElementById('coaching-muscle-dialog');
  const phaseDialog = document.getElementById('coaching-phase-dialog');
  const exercisesDialog = document.getElementById('coaching-exercises-dialog');
  const muscles = document.getElementById('coaching-muscle-options');
  const phaseTitle = document.getElementById('coaching-phase-title');
  const phaseMuscle = document.getElementById('coaching-phase-muscle');
  const phaseOptions = document.getElementById('coaching-phase-options');
  const exercisesTitle = document.getElementById('coaching-exercises-title');
  const context = document.getElementById('coaching-exercises-context');
  const exerciseList = document.getElementById('coaching-exercises-list');
  const training = createExerciseTraining(getOrientation, emgConnection);
  let trigger;
  let muscleButton;
  let phaseButton;
  let freeChoice;
  const panels = [];

  function open(dialog, focusTarget) {
    panels.at(-2)?.classList.add('is-covered');
    panels.at(-1)?.classList.add('is-previous');
    dialog.classList.toggle('is-next', panels.length > 0);
    dialog.showModal();
    panels.push(dialog);
    const scrollRegion = dialog.querySelector('.coaching-rehab-content') ?? dialog;
    scrollRegion.scrollTop = 0;
    focusTarget.focus();
  }

  function closePanel(focusTarget) {
    const dialog = panels.pop();
    dialog.close();
    dialog.classList.remove('is-next');
    const previous = panels.at(-1);
    previous?.classList.remove('is-previous');
    previous?.querySelector('.is-confirmed')?.classList.remove('is-confirmed');
    panels.at(-2)?.classList.remove('is-covered');
    focusTarget?.focus({ preventScroll: true });
  }

  function muscleName() {
    return muscleButton.querySelector('.coaching-muscle-label').textContent;
  }

  function exercisesFor(phase) {
    return phase[muscleButton.dataset.muscle];
  }

  let stopPreview;
  let previews = [];

  function renderExercises(exerciseOptions) {
    stopPreview?.();
    stopPreview = null;

    previews = [];
    const cards = exerciseOptions.map(exercise => {
      const item = document.createElement('li');
      const heading = document.createElement('h3');
      heading.textContent = exercise.name;
      const preview = createExerciseIllustration(exercise.illustration, stop => {
        stopPreview?.();
        stopPreview = stop;
      });
      previews.push(preview);
      const { figure } = preview;
      figure.setAttribute('aria-label', `Animation du mouvement : ${exercise.name}`);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'coaching-exercise-preview';
      button.textContent = 'Ouvrir l’entraînement';
      button.setAttribute('aria-label', `Ouvrir l’entraînement : ${exercise.name}`);

      button.onclick = () => {
        stopPreview?.();
        const scroll = exercisesDialog.querySelector('.coaching-rehab-content');
        const offset = scroll.scrollTop;
        button.classList.add('is-confirmed');
        training.show(exercise, () => {
          // The character may have changed during training.
          previews.forEach(item => item.refresh());
          button.classList.remove('is-confirmed');
          scroll.scrollTop = offset;
          button.focus({ preventScroll: true });
        }, () => {
          // Back to the coaching menu: programme or free choice.
          button.classList.remove('is-confirmed');
          while (panels.length) closePanel();
          trigger?.focus({ preventScroll: true });
        });
      };
      item.append(heading, figure, button);
      return item;
    });
    exerciseList.replaceChildren(...cards);
  }

  function showFreeExercises() {
    exercisesTitle.textContent = 'Choisis un exercice';
    context.textContent = muscleName();
    exercisesDialog.classList.add('is-free');
    renderExercises(REHAB_PHASES.flatMap(exercisesFor));
    open(exercisesDialog, exercisesTitle);
  }

  for (const button of muscles.querySelectorAll('[data-muscle]')) {
    button.onclick = () => {
      muscleButton = button;
      button.classList.add('is-confirmed');
      if (freeChoice) {
        showFreeExercises();
        return;
      }
      phaseMuscle.textContent = muscleName();
      phaseButtons.forEach((phaseOption, index) => {
        phaseOption.hidden = exercisesFor(REHAB_PHASES[index]).length === 0;
      });
      open(phaseDialog, phaseTitle);
    };
  }

  const phaseButtons = REHAB_PHASES.map((phase, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'coaching-phase-option';
    const number = document.createElement('span');
    number.className = 'coaching-phase-number';
    number.textContent = index + 1;
    number.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = phase.title;
    const duration = document.createElement('small');
    duration.textContent = phase.duration;
    button.setAttribute('aria-label', `Phase ${index + 1} : ${phase.title}, ${phase.duration}`);
    button.append(number, label, duration);
    button.onclick = () => {
      phaseButton = button;
      button.classList.add('is-confirmed');
      exercisesTitle.textContent = phase.title;
      context.textContent = `${muscleName()} · ${phase.duration}`;
      renderExercises(exercisesFor(phase));
      exercisesDialog.classList.remove('is-free');
      open(exercisesDialog, exercisesTitle);
    };
    return button;
  });
  phaseOptions.append(...phaseButtons);

  function bindBack(dialog, buttonId, onBack) {
    document.getElementById(buttonId).onclick = onBack;
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      onBack();
    });
  }

  bindBack(muscleDialog, 'coaching-muscle-cancel', () => {
    closePanel(trigger);
  });
  bindBack(phaseDialog, 'coaching-phase-back', () => {
    closePanel(muscleButton);
  });
  bindBack(exercisesDialog, 'coaching-exercises-back', () => {
    stopPreview?.();
    closePanel(freeChoice ? muscleButton : phaseButton);
  });
  return {
    show(openButton, { freeChoice: free = false } = {}) {
      trigger = openButton;
      freeChoice = free;
      const { width, height } = openButton.closest('.coaching-entry-content').getBoundingClientRect();
      document.body.style.setProperty('--dojo-camp-width', `${width}px`);
      document.body.style.setProperty('--dojo-camp-height', `${height}px`);
      open(muscleDialog, muscles.querySelector('button'));
    },
    hide() {
      stopPreview?.();
      training.hide();
      while (panels.length) closePanel();
    }
  };
}
