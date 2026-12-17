/* --------------------------------------------------
   Fichier : src/modes/coaching/audio/DojoAudio.js
   Rôle    : Ambiance sonore du dojo (mode statique)
             - Boucle de ukulélé douce, générée à la volée
               (cordes pincées Karplus-Strong + petite réverbération)
             - Souffle très léger quand le personnage se relève
   Les sons passent par les sorties musique / effets du gestionnaire
   audio : ils suivent les réglages de volume et la coupure du son.
-------------------------------------------------- */

import { getAudioManager } from '../../../core/audio.js';

const TEMPO = 76;                 // battements par minute
const EIGHTH = 60 / TEMPO / 2;    // durée d'une croche (s)
const MUSIC_LEVEL = 0.32;         // volume de la boucle dans le bus musique
const BREATH_LEVEL = 0.05;        // souffle : très, très léger
const LOOKAHEAD = 0.6;            // s programmées à l'avance

// Accords au ukulélé (accordage sol-do-mi-la), notes MIDI des 4 cordes.
const CHORDS = [
  { strings: [69, 60, 64, 69], bass: 45 }, // la mineur
  { strings: [69, 60, 65, 69], bass: 41 }, // fa majeur 7
  { strings: [69, 62, 65, 72], bass: 38 }, // ré mineur 7
  { strings: [68, 62, 64, 71], bass: 40 }  // mi 7
];

// Arpège d'une mesure (indice de corde par croche) ; la 1re croche est grattée.
const PICKING = [null, 3, 2, 3, 0, 3, 2, 1];

// Deux mélodies pentatoniques qui alternent, une mesure par accord :
// [croche, note MIDI].
const MELODIES = [
  [
    [[0, 76], [3, 74], [4, 72], [6, 69]],
    [[0, 72], [2, 69], [4, 72], [5, 74]],
    [[0, 74], [2, 77], [4, 76], [6, 74]],
    [[0, 71], [4, 68], [6, 71]]
  ],
  [
    [[0, 81], [2, 79], [4, 76], [7, 74]],
    [[0, 72], [4, 76], [6, 77]],
    [[0, 74], [3, 72], [4, 69], [6, 72]],
    [[0, 71], [2, 74], [4, 76]]
  ]
];

const midiToFrequency = note => 440 * 2 ** ((note - 69) / 12);

export function createDojoAudio() {
  const audio = getAudioManager();
  const pluckCache = new Map();
  let graph = null;
  let musicBus = null;
  let reverb = null;
  let timer = null;
  let nextStep = 0;      // croche suivante à programmer
  let nextTime = 0;      // heure (contexte audio) de cette croche
  let breathBuffer = null;
  let lastBreath = -Infinity;

  function setup() {
    if (graph) return graph;
    graph = audio.getGraph();
    if (!graph) return null;
    const { context } = graph;

    musicBus = context.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(graph.music);

    // Petite salle en bois : réverbération générée (bruit qui décroît).
    reverb = context.createConvolver();
    const length = Math.round(context.sampleRate * 2.2);
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
      }
    }
    reverb.buffer = impulse;
    const wet = context.createGain();
    wet.gain.value = 0.22;
    reverb.connect(wet).connect(musicBus);
    return graph;
  }

  // Corde pincée (algorithme de Karplus-Strong), mise en cache par note.
  function pluckBuffer(note, sustain = 0.994) {
    const key = `${note}:${sustain}`;
    if (pluckCache.has(key)) return pluckCache.get(key);
    const { context } = graph;
    const rate = context.sampleRate;
    const period = Math.max(2, Math.round(rate / midiToFrequency(note)));
    const length = Math.round(rate * 1.8);
    const buffer = context.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    const ring = new Float32Array(period);
    // Attaque adoucie (nylon) : bruit déjà un peu filtré.
    let previous = 0;
    for (let i = 0; i < period; i++) {
      previous = previous * 0.55 + (Math.random() * 2 - 1) * 0.45;
      ring[i] = previous;
    }
    let index = 0;
    for (let i = 0; i < length; i++) {
      const next = (index + 1) % period;
      const sample = ring[index];
      ring[index] = sustain * 0.5 * (sample + ring[next]);
      data[i] = sample;
      index = next;
    }
    const fade = Math.round(rate * 0.25);
    for (let i = 0; i < fade; i++) data[length - 1 - i] *= i / fade;
    pluckCache.set(key, buffer);
    return buffer;
  }

  function playNote(note, time, velocity, { sustain, tone = 3200 } = {}) {
    const { context } = graph;
    const source = context.createBufferSource();
    source.buffer = pluckBuffer(note, sustain);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = tone;
    const gain = context.createGain();
    gain.gain.value = velocity;
    source.connect(filter).connect(gain);
    gain.connect(musicBus);
    gain.connect(reverb);
    source.onended = () => gain.disconnect();
    source.start(time);
  }

  const humanize = () => (Math.random() - 0.5) * 0.016;

  function scheduleStep(step, time) {
    const bar = Math.floor(step / 8);
    const beat = step % 8;
    const chord = CHORDS[bar % CHORDS.length];
    const cycle = Math.floor(bar / CHORDS.length);

    if (beat === 0) {
      // Grattage doux vers le bas : les cordes se suivent de peu.
      chord.strings.forEach((note, i) => playNote(note, time + i * 0.022 + humanize(), 0.16 + Math.random() * 0.03));
      playNote(chord.bass, time, 0.22, { sustain: 0.997, tone: 900 });
    } else {
      const string = PICKING[beat];
      playNote(chord.strings[string], time + humanize(), 0.1 + Math.random() * 0.04);
      if (beat === 4) playNote(chord.bass + 7, time, 0.12, { sustain: 0.997, tone: 900 });
    }

    // Un tour sur deux : accompagnement seul, puis une mélodie.
    if (cycle % 2 === 1) {
      const melody = MELODIES[Math.floor(cycle / 2) % MELODIES.length][bar % CHORDS.length];
      for (const [at, note] of melody) {
        if (at === beat) playNote(note, time + humanize(), 0.17, { sustain: 0.996, tone: 4200 });
      }
    }
  }

  function scheduler() {
    const { context } = graph;
    // Onglet en arrière-plan : on reprend proprement au lieu de rattraper.
    if (nextTime < context.currentTime) nextTime = context.currentTime + 0.05;
    while (nextTime < context.currentTime + LOOKAHEAD) {
      scheduleStep(nextStep, nextTime);
      nextStep++;
      nextTime += EIGHTH;
    }
  }

  function startMusic() {
    if (timer || !setup()) return;
    const { context } = graph;
    if (context.state === 'suspended') context.resume().catch(() => {});
    const now = context.currentTime;
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setValueAtTime(musicBus.gain.value, now);
    musicBus.gain.linearRampToValueAtTime(MUSIC_LEVEL, now + 2.5);
    nextStep = 0;
    nextTime = now + 0.1;
    scheduler();
    timer = setInterval(scheduler, 120);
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

    if (!breathBuffer) {
      const length = Math.round(context.sampleRate * 1.2);
      breathBuffer = context.createBuffer(1, length, context.sampleRate);
      const data = breathBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    const source = context.createBufferSource();
    source.buffer = breathBuffer;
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
