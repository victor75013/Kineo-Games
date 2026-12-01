import { REHAB_PHASES } from '../texts/rehabPhases.js';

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
  const exerciseStatus = document.getElementById('coaching-exercise-status');
  const startButton = document.getElementById('coaching-isometric-start');
  let trigger;
  let muscleButton;
  let phaseButton;
  let freeChoice;

  function open(dialog, focusTarget) {
    dialog.showModal();
    dialog.scrollTop = 0;
    focusTarget.focus();
  }

  function muscleName() {
    return muscleButton.querySelector('.coaching-muscle-label').textContent;
  }

  function exercisesFor(phase) {
    return phase.both ?? phase[muscleButton.dataset.muscle];
  }

  function showFreeExercises() {
    exercisesTitle.textContent = 'Choisis un exercice';
    context.textContent = muscleName();
    exerciseGoal.hidden = true;
    exerciseStatus.hidden = true;
    startButton.hidden = true;
    exercisesDialog.append(exerciseActions);
    exerciseList.classList.add('coaching-free-exercises');
    let selected;
    const items = REHAB_PHASES.flatMap(phase => exercisesFor(phase).map((name, index) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      const isometric = phase.isometricSession && index === 0;
      button.type = 'button';
      button.className = 'coaching-free-exercise';
      button.textContent = name;
      button.setAttribute('aria-pressed', 'false');
      button.onclick = () => {
        selected?.setAttribute('aria-pressed', 'false');
        selected = button;
        button.setAttribute('aria-pressed', 'true');
        startButton.hidden = !isometric;
        exerciseStatus.hidden = Boolean(isometric);
        exerciseStatus.textContent = isometric ? '' : 'La séance interactive de cet exercice n’est pas encore disponible.';
        item.append(exerciseActions);
      };
      item.append(button);
      return item;
    }));
    exerciseList.replaceChildren(...items);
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
      const items = exercisesFor(phase).map(exercise => {
        const item = document.createElement('li');
        item.textContent = exercise;
        return item;
      });
      exerciseList.replaceChildren(...items);
      exerciseList.classList.remove('coaching-free-exercises');
      exercisesDialog.append(exerciseActions);
      objective.textContent = phase.objective;
      exerciseGoal.hidden = false;
      exerciseStatus.hidden = true;
      startButton.hidden = !phase.isometricSession;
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
    exercisesDialog.close();
    if (freeChoice) open(muscleDialog, muscleButton);
    else open(phaseDialog, phaseButton);
  });
  startButton.onclick = () => {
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
      for (const dialog of [muscleDialog, phaseDialog, exercisesDialog]) {
        if (dialog.open) dialog.close();
      }
    }
  };
}
