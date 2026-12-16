/* --------------------------------------------------
   Fichier : src/modes/coaching/ui/CoachingScreen.js
   Rôle    : Interface utilisateur active du mode Coaching
   Responsabilité : affichage pur — reçoit des données, ne connaît pas la logique
   Qui le modifie : Direction Artistique Interface Coaching
-------------------------------------------------- */

import { COACHING_TEXTS, COACHING_PHASE } from '../texts/texts.js';
import { createExerciseIllustration } from './ExerciseIllustration.js';

// ─── Helpers d'animation ─────────────────────────────────────────────────────

/**
 * Rejoue une animation CSS en forçant un reflow minimal.
 * On retire la classe, on lit offsetWidth (force layout), on remet la classe.
 * @param {HTMLElement} el
 * @param {string} className
 */
function replayAnimation(el, className) {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

// ─── PhaseDisplay ─────────────────────────────────────────────────────────────

/**
 * Gère l'affichage et les états CSS du texte de consigne principale.
 * Encapsule toute la logique de classe CSS liée aux phases.
 * La comparaison se fait sur l'identifiant de phase (enum COACHING_PHASE),
 * jamais sur le texte affiché.
 */
function createPhaseDisplay(element) {
  let activePhase = null;

  function setPhase(phase, progress) {
    const text = COACHING_TEXTS.phase[phase];
    if (text === undefined) {
      console.warn(`[PhaseDisplay] Phase inconnue : "${phase}"`);
      return;
    }

    // Changement de phase → animation pop + mise à jour texte
    if (phase !== activePhase) {
      activePhase = phase;
      element.textContent = text;
      // data-text alimente le ::before CSS (technique clip-path, sans background-clip)
      element.dataset.text = text;
      replayAnimation(element, 'anim-pop');
    }

    // Nettoyer toutes les classes d'état avant d'appliquer la bonne
    element.classList.remove('is-holding', 'is-shaking');
    element.style.removeProperty('--hold-progress');
    element.style.removeProperty('--shake-intensity');

    if (phase === COACHING_PHASE.HOLD) {
      const safeProgress = Math.min(1, Math.max(0, progress ?? 0));
      element.classList.add('is-holding');
      element.style.setProperty('--hold-progress', `${(safeProgress * 100).toFixed(1)}%`);

      // Tremblement progressif à partir de 70% de l'effort
      if (safeProgress >= 0.70) {
        const intensity = ((safeProgress - 0.70) / 0.30).toFixed(2);
        element.classList.add('is-shaking');
        element.style.setProperty('--shake-intensity', intensity);
      }
    }
  }

  function reset() {
    activePhase = null;
    element.textContent = '';
    delete element.dataset.text;
    element.classList.remove('is-holding', 'is-shaking', 'anim-pop');
    element.style.removeProperty('--hold-progress');
    element.style.removeProperty('--shake-intensity');
  }

  return { setPhase, reset };
}

// ─── GaugeDisplay ─────────────────────────────────────────────────────────────

/**
 * Gère la barre de répétitions à cases (slots).
 * Reconstruit les slots uniquement quand le total change (idempotent).
 */
function createGaugeDisplay(container) {
  let slots = [];
  let builtForTotal = 0;

  function build(total) {
    if (total === builtForTotal) return; // Pas besoin de reconstruire
    container.innerHTML = '';
    slots = [];
    builtForTotal = total;
    for (let i = 0; i < total; i++) {
      const slot = document.createElement('div');
      slot.className = 'coaching-gauge-slot';
      slot.setAttribute('aria-hidden', 'true');
      container.appendChild(slot);
      slots.push(slot);
    }
  }

  function update(completedCount) {
    const safe = Math.min(slots.length, Math.max(0, completedCount));
    slots.forEach((slot, i) => {
      slot.classList.toggle('is-filled', i < safe);
    });
  }

  function reset() {
    slots = [];
    builtForTotal = 0;
    container.innerHTML = '';
  }

  return { build, update, reset };
}

// ─── CoachingScreen ───────────────────────────────────────────────────────────

export function createCoachingScreen() {
  // Récupération des éléments DOM — on vérifie leur existence
  const coachingUi = document.getElementById('coaching-ui');
  const muscleEl   = document.getElementById('coaching-muscle');
  const phaseEl    = document.getElementById('coaching-phase');
  const repsEl     = document.getElementById('coaching-reps');
  const gaugeEl    = document.getElementById('coaching-gauge');
  const homeBtn    = document.getElementById('coaching-home-btn');
  const stageEl    = document.getElementById('coaching-session-stage');

  if (!coachingUi || !phaseEl || !repsEl || !gaugeEl || !homeBtn) {
    console.error('[CoachingScreen] Éléments DOM introuvables. Vérifier index.html.');
  }

  const phaseDisplay = createPhaseDisplay(phaseEl);
  const gaugeDisplay = createGaugeDisplay(gaugeEl);

  homeBtn.textContent = COACHING_TEXTS.homeButton;

  // ── Démonstration 3D de l'exercice guidé ───────────────────────────────────
  let session = null;
  let sessionPhase = null;

  function mountExercise(key) {
    unmountExercise();
    coachingUi.classList.toggle('has-exercise', Boolean(key));
    if (!key) return;
    session = createExerciseIllustration(key, () => {}, { training: true, meter: 'Contraction' });
    stageEl.append(session.figure);
  }

  function unmountExercise() {
    session?.stop();
    session = null;
    sessionPhase = null;
    stageEl.replaceChildren();
    stageEl.classList.remove('is-shaking');
    stageEl.style.removeProperty('--shake-intensity');
    coachingUi.classList.remove('has-exercise');
  }

  function syncExercise(phase, progress) {
    if (!session) return;
    if (phase !== sessionPhase) {
      // La contraction est maintenue jusqu'au relâchement, puis le corps se détend.
      if (phase === COACHING_PHASE.HOLD) session.showEffort(1);
      else if (phase === COACHING_PHASE.CONTRACT) session.showEffort(0);
      sessionPhase = phase;
    }
    const shaking = phase === COACHING_PHASE.HOLD && progress >= .7;
    stageEl.classList.toggle('is-shaking', shaking);
    if (shaking) stageEl.style.setProperty('--shake-intensity', ((progress - .7) / .3).toFixed(2));
  }

  // ── API publique ────────────────────────────────────────────────────────────

  /**
   * Affiche l'UI et initialise tous les composants.
   * buildSlots est appelé ici (et uniquement ici) pour construire la jauge.
   * @param {{ muscle: string, phase: string, progress?: number, repetition: number, totalRepetitions: number, onHome: Function }} params
   */
  function show({ muscle, exercise, phase, progress = 0, repetition, totalRepetitions, onHome }) {
    muscleEl.textContent = muscle;
    mountExercise(exercise);
    gaugeDisplay.build(totalRepetitions);
    gaugeDisplay.update(repetition - 1);
    phaseDisplay.setPhase(phase, progress);
    syncExercise(phase, progress);
    repsEl.textContent = COACHING_TEXTS.repetition(repetition, totalRepetitions);
    homeBtn.onclick = onHome;
    coachingUi.style.display = 'flex';
  }

  /**
   * Met à jour l'UI à chaque frame / événement.
   * gaugeDisplay.build() est un no-op si le total n'a pas changé.
   * @param {{ phase: string, progress?: number, repetition: number, totalRepetitions: number }} params
   */
  function update({ phase, progress = 0, repetition, totalRepetitions }) {
    gaugeDisplay.build(totalRepetitions);     // no-op si déjà construit pour ce total
    gaugeDisplay.update(repetition - 1);
    phaseDisplay.setPhase(phase, progress);
    syncExercise(phase, progress);
    repsEl.textContent = COACHING_TEXTS.repetition(repetition, totalRepetitions);
  }

  /**
   * Cache l'UI et remet TOUS les états à zéro pour la prochaine session.
   * Cruciale : reset de activePhase → garantit que "contract" re-déclenche
   * l'animation pop même si c'était déjà la dernière phase de la session précédente.
   */
  function hide() {
    coachingUi.style.display = 'none';
    unmountExercise();
    phaseDisplay.reset();
    gaugeDisplay.reset();
    homeBtn.onclick = null;
  }

  return { show, update, hide };
}
