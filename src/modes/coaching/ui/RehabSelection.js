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
  const objective = document.getElementById('coaching-exercises-objective');
  const exerciseGoal = document.getElementById('coaching-exercises-goal');
  const training = createExerciseTraining(getOrientation, emgConnection);
  let trigger;
  let muscleButton;
  let phaseButton;
  let freeChoice;

  function open(dialog, focusTarget) {
    dialog.showModal();
    const scrollRegion = dialog.querySelector('.coaching-rehab-content') ?? dialog;
    scrollRegion.scrollTop = 0;
    focusTarget.focus();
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
        exercisesDialog.close();
        training.show(exercise, () => {
          // The character may have changed during training.
          previews.forEach(item => item.refresh());
          exercisesDialog.showModal();
          scroll.scrollTop = offset;
          button.focus({ preventScroll: true });
        }, () => {
          // Back to the coaching menu: programme or free choice.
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
    exerciseGoal.hidden = true;
    renderExercises(REHAB_PHASES.flatMap(exercisesFor));
    muscleDialog.close();
    open(exercisesDialog, exercisesTitle);
  }

  for (const button of muscles.querySelectorAll('[data-muscle]')) {
    button.onclick = () => {
      muscleButton = button;
      if (freeChoice) {
        showFreeExercises();
        return;
      }
      phaseMuscle.textContent = muscleName();
      phaseButtons.forEach((phaseOption, index) => {
        phaseOption.hidden = exercisesFor(REHAB_PHASES[index]).length === 0;
      });
      muscleDialog.close();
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
      exercisesTitle.textContent = phase.title;
      context.textContent = `${muscleName()} · ${phase.duration}`;
      renderExercises(exercisesFor(phase));
      objective.textContent = phase.objective;
      exerciseGoal.hidden = false;
      phaseDialog.close();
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
    muscleDialog.close();
    trigger.focus();
  });
  bindBack(phaseDialog, 'coaching-phase-back', () => {
    phaseDialog.close();
    open(muscleDialog, muscleButton);
  });
  bindBack(exercisesDialog, 'coaching-exercises-back', () => {
    stopPreview?.();
    exercisesDialog.close();
    if (freeChoice) open(muscleDialog, muscleButton);
    else open(phaseDialog, phaseButton);
  });
  return {
    show(openButton, { freeChoice: free = false } = {}) {
      trigger = openButton;
      freeChoice = free;
      open(muscleDialog, muscles.querySelector('button'));
    },
    hide() {
      stopPreview?.();
      training.hide();
      for (const dialog of [muscleDialog, phaseDialog, exercisesDialog]) {
        if (dialog.open) dialog.close();
      }
    }
  };
}
