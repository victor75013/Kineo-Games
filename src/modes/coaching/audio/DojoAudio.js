/* --------------------------------------------------
   Fichier : src/modes/coaching/audio/DojoAudio.js
   Rôle    : Ambiance sonore du dojo (mode statique)
             - Boucle chill, apaisante et motivante, générée à la
               volée : piano feutré, ukulélé (Karplus-Strong), nappe
               aérienne, basse douce et petit groove régulier (kick,
               claquements de doigts, shaker). 88 BPM. Composition
               originale.
             - Souffle très léger quand le personnage se relève
   Les sons passent par les sorties musique / effets du gestionnaire
   audio : ils suivent les réglages de volume et la coupure du son.
-------------------------------------------------- */

import { getAudioManager } from '../../../core/audio.js';

const TEMPO = 88;                 // battements par minute
const STEP = 60 / TEMPO / 4;      // une double croche (s)
const STEPS_PER_BAR = 16;
const MUSIC_LEVEL = 0.34;         // volume de la boucle dans le bus musique
const BREATH_LEVEL = 0.05;        // souffle : très, très léger
const LOOKAHEAD = 0.5;            // s programmées à l'avance

// Grille de 4 mesures, chaude et lumineuse (notes MIDI).
// piano : accord tenu ; uke : 4 cordes ; pad : nappe ; root : basse.
const PROGRESSION = [
  { piano: [53, 57, 60, 64, 67], uke: [69, 60, 64, 69], pad: [57, 64, 67], root: 41 }, // fa majeur 9
  { piano: [52, 55, 59, 62],     uke: [67, 59, 62, 67], pad: [55, 62, 67], root: 40 }, // mi mineur 7
  { piano: [57, 60, 64, 67, 71], uke: [67, 60, 64, 71], pad: [60, 64, 71], root: 45 }, // la mineur 9
  { piano: [55, 60, 62, 67],     uke: [67, 60, 62, 67], pad: [55, 62, 67], root: 43 }  // sol sus4
];

// Ukulélé : grattage syncopé sur une mesure [double croche, sens, force].
const UKE = [[0, 1, 1], [3, -1, .6], [6, 1, .8], [8, -1, .6], [10, 1, .9], [13, -1, .6], [14, 1, .7]];

// Mélodie de piano (pentatonique de do), une phrase par mesure,
// deux variantes qui alternent : [double croche, note MIDI].
const MELODIES = [
  [[[0, 76], [6, 79], [10, 76], [12, 74]], [[0, 74], [8, 71], [12, 74]],
   [[0, 72], [4, 76], [8, 79], [12, 81]], [[0, 79], [6, 76], [12, 74]]],
  [[[2, 81], [6, 79], [8, 76]], [[0, 79], [4, 76], [10, 74]],
   [[0, 76], [6, 72], [10, 74], [12, 76]], [[0, 74], [8, 72]]]
];

// Quatre sections de 8 mesures, puis la boucle recommence.
const SECTIONS = [
  { uke: false, beat: false, bass: false, melody: false, shaker: false }, // piano + nappe
  { uke: true, beat: true, bass: false, melody: false, shaker: false },
  { uke: true, beat: true, bass: true, melody: true, shaker: true },      // tout le monde
  { uke: true, beat: false, bass: true, melody: true, shaker: false }     // respiration
];

const midiToFrequency = note => 440 * 2 ** ((note - 69) / 12);

export function createDojoAudio() {
  const audio = getAudioManager();
  const pluckCache = new Map();
  let graph = null;
  let musicBus = null;
  let reverb = null;
  let noise = null;
  let timer = null;
  let nextStep = 0;      // double croche suivante à programmer
  let nextTime = 0;      // heure (contexte audio) de cette double croche
  let lastBreath = -Infinity;

  function setup() {
    if (graph) return graph;
    graph = audio.getGraph();
    if (!graph) return null;
    const { context } = graph;

    musicBus = context.createGain();
    musicBus.gain.value = 0;
    // Un léger compresseur garde le mix feutré et homogène.
    const glue = context.createDynamicsCompressor();
    glue.threshold.value = -18;
    glue.ratio.value = 3;
    glue.attack.value = 0.01;
    glue.release.value = 0.25;
    musicBus.connect(glue).connect(graph.music);

    // Réverbération courte et retenue.
    reverb = context.createConvolver();
    const length = Math.round(context.sampleRate * 2.6);
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
      }
    }
    reverb.buffer = impulse;
    const wet = context.createGain();
    wet.gain.value = 0.2;
    reverb.connect(wet).connect(musicBus);

    // Bruit partagé par les percussions et le souffle.
    noise = context.createBuffer(1, Math.round(context.sampleRate * 1.2), context.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return graph;
  }

  // Sortie d'un instrument : panoramique + envoi en réverbération.
  function channel(pan, send = 0.6) {
    const { context } = graph;
    const input = context.createGain();
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    input.connect(panner).connect(musicBus);
    if (send > 0) {
      const sendGain = context.createGain();
      sendGain.gain.value = send;
      panner.connect(sendGain).connect(reverb);
    }
    return input;
  }

  // Corde de ukulélé pincée (Karplus-Strong), mise en cache par note.
  function pluckBuffer(note) {
    if (pluckCache.has(note)) return pluckCache.get(note);
    const { context } = graph;
    const rate = context.sampleRate;
    const period = Math.max(2, Math.round(rate / midiToFrequency(note)));
    const length = Math.round(rate * 1.4);
    const buffer = context.createBuffer(1, length, rate);
    const out = buffer.getChannelData(0);
    const ring = new Float32Array(period);
    let previous = 0;
    for (let i = 0; i < period; i++) {
      previous = previous * 0.5 + (Math.random() * 2 - 1) * 0.5;
      ring[i] = previous;
    }
    let index = 0;
    for (let i = 0; i < length; i++) {
      const next = (index + 1) % period;
      const sample = ring[index];
      ring[index] = 0.992 * 0.5 * (sample + ring[next]);
      out[i] = sample;
      index = next;
    }
    const fade = Math.round(rate * 0.2);
    for (let i = 0; i < fade; i++) out[length - 1 - i] *= i / fade;
    pluckCache.set(note, buffer);
    return buffer;
  }

  let pianoOut;
  let ukeOut;
  let padOut;
  let bassOut;
  let drumsOut;
  let snapOut;
  let shakerOut;

  // Piano feutré : quelques harmoniques sinusoïdales, attaque douce,
  // longue extinction, aigus atténués (marteaux en feutre).
  function pianoNote(note, time, velocity, length) {
    const { context } = graph;
    const frequency = midiToFrequency(note);
    const tone = context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 1500 + velocity * 2500;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(velocity, time + 0.008);
    gain.gain.setTargetAtTime(velocity * 0.35, time + 0.01, 0.5);
    gain.gain.setTargetAtTime(0.0001, time + length, 0.35);
    tone.connect(gain).connect(pianoOut);
    const end = time + length + 1.6;
    [[1, 1], [2.003, 0.4], [3.01, 0.16], [4.03, 0.06]].forEach(([ratio, level], i) => {
      const osc = context.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = frequency * ratio;
      const partial = context.createGain();
      partial.gain.value = level;
      osc.connect(partial).connect(tone);
      osc.start(time);
      osc.stop(end);
      if (i === 0) osc.onended = () => gain.disconnect();
    });
  }

  function ukeStrum(notes, time, direction, velocity) {
    const { context } = graph;
    const order = direction > 0 ? notes : [...notes].reverse();
    order.forEach((note, i) => {
      const at = time + i * 0.011 + humanize();
      const source = context.createBufferSource();
      source.buffer = pluckBuffer(note);
      const tone = context.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 3400;
      const gain = context.createGain();
      gain.gain.setValueAtTime(velocity * (0.9 + Math.random() * 0.2), at);
      gain.gain.setTargetAtTime(0.0001, at + STEP * 2.6, 0.06);
      source.connect(tone).connect(gain).connect(ukeOut);
      source.onended = () => gain.disconnect();
      source.start(at);
      source.stop(at + 1.2);
    });
  }

  // Nappe aérienne : deux triangles légèrement désaccordés, filtrés.
  function pad(notes, time, length) {
    const { context } = graph;
    const tone = context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 900;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.05, time + 1.2);
    gain.gain.setTargetAtTime(0.0001, time + length - 0.2, 0.5);
    tone.connect(gain).connect(padOut);
    const end = time + length + 2;
    let first = true;
    for (const note of notes) {
      for (const detune of [-7, 7]) {
        const osc = context.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = midiToFrequency(note);
        osc.detune.value = detune;
        osc.connect(tone);
        osc.start(time);
        osc.stop(end);
        if (first) { osc.onended = () => gain.disconnect(); first = false; }
      }
    }
  }

  function bassNote(note, time, length) {
    const { context } = graph;
    const osc = context.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = midiToFrequency(note);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.5, time + 0.02);
    gain.gain.setTargetAtTime(0.3, time + 0.05, 0.3);
    gain.gain.setTargetAtTime(0.0001, time + length * 0.9, 0.08);
    osc.connect(gain).connect(bassOut);
    osc.onended = () => gain.disconnect();
    osc.start(time);
    osc.stop(time + length + 0.5);
  }

  function kick(time, level = 0.4) {
    const { context } = graph;
    const osc = context.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, time);
    osc.frequency.exponentialRampToValueAtTime(45, time + 0.12);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(level, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.34);
    osc.connect(gain).connect(drumsOut);
    osc.onended = () => gain.disconnect();
    osc.start(time);
    osc.stop(time + 0.36);
  }

  // Bruit filtré bref : claquement de doigts, shaker.
  function noiseHit(output, time, { frequency, q, level, decay, rate = 1 }) {
    const { context } = graph;
    const source = context.createBufferSource();
    source.buffer = noise;
    source.playbackRate.value = rate;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = frequency;
    band.Q.value = q;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(level, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);
    source.connect(band).connect(gain).connect(output);
    source.onended = () => gain.disconnect();
    source.start(time, Math.random() * 0.8);
    source.stop(time + decay + 0.05);
  }

  const humanize = () => (Math.random() - 0.5) * 0.012;

  function scheduleStep(step, time) {
    const stepInBar = step % STEPS_PER_BAR;
    const bar = Math.floor(step / STEPS_PER_BAR);
    const chordIndex = bar % PROGRESSION.length;
    const chord = PROGRESSION[chordIndex];
    const sectionIndex = Math.floor(bar / 8) % SECTIONS.length;
    const section = SECTIONS[sectionIndex];
    const barLength = STEPS_PER_BAR * STEP;

    if (stepInBar === 0) {
      chord.piano.forEach((note, i) => pianoNote(note, time + i * 0.006 + humanize(), 0.12, barLength * 0.55));
      pad(chord.pad, time, barLength);
      if (section.bass) bassNote(chord.root, time, STEP * 6);
    }
    // Rappel doux de l'accord au piano, à contretemps.
    if (stepInBar === 10) {
      chord.piano.slice(1).forEach((note, i) => pianoNote(note, time + i * 0.006 + humanize(), 0.07, barLength * 0.3));
    }
    if (section.bass && stepInBar === 8) bassNote(chord.root + 7, time, STEP * 4);
    if (section.bass && stepInBar === 14) bassNote(chord.root + 12, time, STEP * 2);

    if (section.uke) {
      for (const [at, direction, force] of UKE) {
        if (at === stepInBar) ukeStrum(chord.uke, time, direction, 0.11 * force);
      }
    }
    if (section.melody) {
      const phrase = MELODIES[Math.floor(bar / 4) % MELODIES.length][chordIndex];
      for (const [at, note] of phrase) {
        if (at === stepInBar) pianoNote(note, time + humanize(), 0.13, STEP * 5);
      }
    }
    if (section.beat) {
      if (stepInBar === 0 || stepInBar === 8) kick(time);
      if (stepInBar === 7) kick(time, 0.18);
      if (stepInBar === 4 || stepInBar === 12) {
        noiseHit(snapOut, time + humanize(), { frequency: 2300, q: 1.5, level: 0.22, decay: 0.1 });
      }
    }
    if (section.shaker && stepInBar % 2 === 0) {
      const strong = stepInBar % 4 === 2;
      noiseHit(shakerOut, time + humanize(), { frequency: 7000, q: 0.9, level: strong ? 0.045 : 0.022, decay: 0.05, rate: 1.4 });
    }
  }

  function scheduler() {
    const { context } = graph;
    // Onglet en arrière-plan : on reprend proprement au lieu de rattraper.
    if (nextTime < context.currentTime) nextTime = context.currentTime + 0.05;
    while (nextTime < context.currentTime + LOOKAHEAD) {
      scheduleStep(nextStep, nextTime);
      nextStep++;
      nextTime += STEP;
    }
  }

  function startMusic() {
    if (timer || !setup()) return;
    const { context } = graph;
    if (context.state === 'suspended') context.resume().catch(() => {});
    pianoOut ??= channel(-0.12, 0.9);
    ukeOut ??= channel(0.3, 0.6);
    padOut ??= channel(0, 1);
    bassOut ??= channel(0, 0);
    drumsOut ??= channel(0, 0.2);
    snapOut ??= channel(-0.3, 0.8);
    shakerOut ??= channel(0.35, 0.4);
    const now = context.currentTime;
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setValueAtTime(musicBus.gain.value, now);
    musicBus.gain.linearRampToValueAtTime(MUSIC_LEVEL, now + 2.5);
    nextStep = 0;
    nextTime = now + 0.1;
    scheduler();
    timer = setInterval(scheduler, 100);
  }

  function stopMusic({ fadeOut = 1.2 } = {}) {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
    const { context } = graph;
    const now = context.currentTime;
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setValueAtTime(musicBus.gain.value, now);
    musicBus.gain.linearRampToValueAtTime(0, now + fadeOut);
  }

  // Souffle léger : bruit filtré, montée rapide, longue retombée.
  function breathe() {
    if (!setup()) return;
    const { context } = graph;
    const now = context.currentTime;
    if (now - lastBreath < 1.6) return;
    lastBreath = now;

    const source = context.createBufferSource();
    source.buffer = noise;
    source.playbackRate.value = 0.9 + Math.random() * 0.2;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 650 + Math.random() * 200;
    band.Q.value = 0.8;
    const high = context.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 260;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(BREATH_LEVEL, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    source.connect(band).connect(high).connect(gain).connect(graph.sfx);
    source.onended = () => gain.disconnect();
    source.start(now);
    source.stop(now + 1);
  }

  return { startMusic, stopMusic, breathe };
}

let dojoAudio = null;

export function getDojoAudio() {
  dojoAudio ??= createDojoAudio();
  return dojoAudio;
}
