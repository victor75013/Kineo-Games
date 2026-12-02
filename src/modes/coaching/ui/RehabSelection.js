import { REHAB_PHASES } from '../texts/rehabPhases.js';
import { createExerciseIllustration } from './ExerciseIllustration.js';

export function createRehabSelection(onStart) {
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
  const exerciseActions = document.getElementById('coaching-exercise-actions');
  const exercisesContent = exerciseActions.parentElement;
  const exerciseStatus = document.getElementById('coaching-exercise-status');
  const startButton = document.getElementById('coaching-isometric-start');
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
    return phase.both ?? phase[muscleButton.dataset.muscle];
  }

  let selectedButton;
  let stopPreview;

  function clearSelection() {
    selectedButton?.setAttribute('aria-pressed', 'false');
    selectedButton = null;
  }

  function renderExercises(exerciseOptions) {
    stopPreview?.();
    stopPreview = null;
    clearSelection();
    exerciseStatus.hidden = true;
    startButton.hidden = true;
    exercisesContent.append(exerciseActions);

    const cards = exerciseOptions.map(exercise => {
      const item = document.createElement('li');
      const heading = document.createElement('h3');
      heading.textContent = exercise.name;
      const illustration = createExerciseIllustration(exercise.illustration, stop => {
        stopPreview?.();
        stopPreview = stop;
      });
      illustration.setAttribute('aria-label', `Animation du mouvement : ${exercise.name}`);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'coaching-exercise-preview';
      button.textContent = 'Choisir cet exercice';
      button.setAttribute('aria-label', `Choisir cet exercice : ${exercise.name}`);
      button.setAttribute('aria-pressed', 'false');

      button.onclick = () => {
        if (selectedButton === button) {
          clearSelection();
          exerciseActions.hidden = true;
          return;
        }
        clearSelection();
        selectedButton = button;
        button.setAttribute('aria-pressed', 'true');
        startButton.hidden = !exercise.isometric;
        exerciseStatus.hidden = Boolean(exercise.isometric);
        exerciseStatus.textContent = exercise.isometric ? '' : 'La séance interactive de cet exercice n’est pas encore disponible.';
        exerciseActions.hidden = false;
        item.append(exerciseActions);
      };
      item.append(heading, illustration, button);
      return item;
    });
    exerciseActions.hidden = true;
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
      muscleDialog.close();
      open(phaseDialog, phaseTitle);
    };
  }

  REHAB_PHASES.forEach((phase, index) => {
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
    phaseOptions.append(button);
  });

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
    clearSelection();
    exercisesDialog.close();
    if (freeChoice) open(muscleDialog, muscleButton);
    else open(phaseDialog, phaseButton);
  });
  startButton.onclick = () => {
    stopPreview?.();
    clearSelection();
    exercisesDialog.close();
    onStart(muscleName());
  };

  return {
    show(openButton, { freeChoice: free = false } = {}) {
      trigger = openButton;
      freeChoice = free;
      open(muscleDialog, muscles.querySelector('button'));
    },
    hide() {
      stopPreview?.();
      clearSelection();
      for (const dialog of [muscleDialog, phaseDialog, exercisesDialog]) {
        if (dialog.open) dialog.close();
      }
    }
  };
}
