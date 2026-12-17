/* --------------------------------------------------
   Fichier : src/core/audio.js
   Rôle    : Gestionnaire audio centralisé (Web Audio API)
             - Musique d'ambiance (homepage, modes) avec fades
             - Effets sonores (UI, gameplay)
             - Préférences utilisateur (volume, mute) persistées
   Qui le modifie : Développeur Audio / Intégrateur Système
-------------------------------------------------- */

const AUDIO_PREFS_KEY = 'kineo-audio-prefs';
const DEFAULT_PREFS = {
  masterVolume: 0.7,
  musicVolume: 0.5,
  sfxVolume: 0.8,
  muted: false
};

function clampVolume(value, fallback = 1) {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function sanitizePrefs(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFS };
  return {
    masterVolume: clampVolume(raw.masterVolume, DEFAULT_PREFS.masterVolume),
    musicVolume: clampVolume(raw.musicVolume, DEFAULT_PREFS.musicVolume),
    sfxVolume: clampVolume(raw.sfxVolume, DEFAULT_PREFS.sfxVolume),
    muted: Boolean(raw.muted)
  };
}

/**
 * Charge les préférences audio depuis localStorage
 */
function loadAudioPrefs() {
  try {
    const stored = localStorage.getItem(AUDIO_PREFS_KEY);
    if (stored) {
      return sanitizePrefs(JSON.parse(stored));
    }
  } catch {
    // Ignore errors, use defaults
  }
  return { ...DEFAULT_PREFS };
}

/**
 * Sauvegarde les préférences audio dans localStorage
 */
function saveAudioPrefs(prefs) {
  try {
    localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore errors
  }
}

/**
 * Crée le gestionnaire audio
 * @returns {AudioManager} Instance du gestionnaire audio
 */
export function createAudioManager() {
  let audioContext = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let currentMusic = null; // { key, source, fadeGain }
  const fadingOutTracks = new Set();

  let prefs = loadAudioPrefs();
  let isInitialized = false;

  const audioBuffers = new Map();
  const pendingPreloads = new Map();

  /**
   * Initialise l'AudioContext (sans bloquer si déjà créé)
   */
  function ensureAudioContext() {
    if (audioContext) return audioContext;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      console.warn('[Audio] Web Audio API non supportée par ce navigateur.');
      return null;
    }

    audioContext = new AudioCtx();
    masterGain = audioContext.createGain();
    musicGain = audioContext.createGain();
    sfxGain = audioContext.createGain();

    musicGain.connect(masterGain);
    sfxGain.connect(masterGain);
    masterGain.connect(audioContext.destination);

    isInitialized = true;
    applyVolume();

    return audioContext;
  }

  /**
   * Applique les volumes actuels aux nœuds de gain
   */
  function applyVolume() {
    if (!masterGain || !musicGain || !sfxGain || !audioContext) return;

    const now = audioContext.currentTime;
    const master = prefs.muted ? 0 : prefs.masterVolume;

    masterGain.gain.setValueAtTime(master, now);
    musicGain.gain.setValueAtTime(prefs.musicVolume, now);
    sfxGain.gain.setValueAtTime(prefs.sfxVolume, now);
  }

  /**
   * Débloque l'AudioContext suite à une interaction utilisateur
   * @returns {Promise<boolean>} true si le contexte est actif ('running')
   */
  async function unlockAudio() {
    const ctx = ensureAudioContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    return ctx.state === 'running';
  }

  /**
   * Précharge un fichier audio (déduplique les appels concurrents)
   * @param {string} key - Clé d'identification
   * @param {string} url - Chemin vers le fichier audio
   */
  function preload(key, url) {
    if (audioBuffers.has(key)) {
      return Promise.resolve(audioBuffers.get(key));
    }
    if (pendingPreloads.has(key)) {
      return pendingPreloads.get(key);
    }

    const ctx = ensureAudioContext();
    if (!ctx) return Promise.resolve(null);

    const loadPromise = (async () => {
      try {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        const buffer = await ctx.decodeAudioData(arrayBuffer);
        audioBuffers.set(key, buffer);
        return buffer;
      } catch (error) {
        console.warn(`[Audio] Échec du chargement: ${key} (${url})`, error);
        return null;
      } finally {
        pendingPreloads.delete(key);
      }
    })();

    pendingPreloads.set(key, loadPromise);
    return loadPromise;
  }

  /**
   * Précharge plusieurs fichiers audio
   * @param {Record<string, string>} manifest - Objet {key: url}
   */
  async function preloadAll(manifest) {
    await Promise.all(
      Object.entries(manifest).map(([key, url]) => preload(key, url))
    );
  }

  function cleanupTrack(track) {
    if (!track) return;
    fadingOutTracks.delete(track);
    try {
      track.source.disconnect();
    } catch {
      // Ignore if already disconnected
    }
    try {
      track.fadeGain.disconnect();
    } catch {
      // Ignore if already disconnected
    }
  }

  /**
   * Joue une musique en boucle
   * @param {string} key - Clé du buffer préchargé
   * @param {Object} options - Options de lecture
   * @param {number} options.fadeIn - Durée du fade-in en secondes
   * @param {number} options.fadeOut - Durée du fade-out de la musique précédente
   * @param {number} options.delay - Délai avant démarrage
   * @param {number} options.volume - Volume relatif de la piste (0-1)
   */
  function playMusic(key, options = {}) {
    const { fadeIn = 1.0, fadeOut = 1.0, delay = 0, volume = 1.0 } = options;
    const buffer = audioBuffers.get(key);

    if (!buffer) {
      console.warn(`[Audio] Musique non trouvée: ${key}`);
      return null;
    }

    const ctx = ensureAudioContext();
    if (!ctx) return null;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (currentMusic) {
      stopMusic({ fadeOut });
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const fadeGain = ctx.createGain();
    source.connect(fadeGain);
    fadeGain.connect(musicGain);

    const track = { key, source, fadeGain };
    currentMusic = track;

    source.onended = () => {
      if (currentMusic === track) {
        currentMusic = null;
      }
      cleanupTrack(track);
    };

    const targetVolume = clampVolume(volume, 1);
    const startTime = ctx.currentTime + Math.max(0, delay);
    const safeFadeIn = Math.max(0, fadeIn);

    if (safeFadeIn > 0) {
      fadeGain.gain.setValueAtTime(0, startTime);
      fadeGain.gain.linearRampToValueAtTime(targetVolume, startTime + safeFadeIn);
    } else {
      fadeGain.gain.setValueAtTime(targetVolume, startTime);
    }

    source.start(startTime);

    return {
      stop: (opts) => stopMusic(opts),
      fadeGain
    };
  }

  /**
   * Arrête la musique actuelle avec fade-out
   * @param {Object} options - Options d'arrêt
   * @param {number} options.fadeOut - Durée du fade-out en secondes
   */
  function stopMusic(options = {}) {
    const { fadeOut = 1.0 } = options;
    if (!currentMusic || !audioContext) return;

    const track = currentMusic;
    currentMusic = null;
    fadingOutTracks.add(track);

    const now = audioContext.currentTime;
    const safeFadeOut = Math.max(0, fadeOut);
    const stopTime = now + safeFadeOut;

    const { gain } = track.fadeGain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);

    if (safeFadeOut > 0) {
      gain.linearRampToValueAtTime(0, stopTime);
    } else {
      gain.setValueAtTime(0, now);
    }

    try {
      track.source.stop(stopTime);
    } catch {
      cleanupTrack(track);
    }
  }

  /**
   * Joue un effet sonore (one-shot)
   * @param {string} key - Clé du buffer préchargé
   * @param {Object} options - Options de lecture
   * @param {number} options.volume - Volume relatif (0-1)
   * @param {number} options.pitch - Variation de pitch (0.25-4)
   */
  function playSFX(key, options = {}) {
    const { volume = 1, pitch = 1 } = options;
    const buffer = audioBuffers.get(key);

    if (!buffer) {
      console.warn(`[Audio] SFX non trouvé: ${key}`);
      return null;
    }

    const ctx = ensureAudioContext();
    if (!ctx) return null;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = Number.isFinite(pitch)
      ? Math.max(0.25, Math.min(4, pitch))
      : 1;

    const gain = ctx.createGain();
    gain.gain.value = clampVolume(volume, 1);

    source.connect(gain);
    gain.connect(sfxGain);

    source.onended = () => {
      try {
        source.disconnect();
        gain.disconnect();
      } catch {
        // Ignore
      }
    };

    source.start();
    return source;
  }

  function setMasterVolume(value) {
    prefs.masterVolume = clampVolume(value, prefs.masterVolume);
    applyVolume();
    saveAudioPrefs(prefs);
  }

  function setMusicVolume(value) {
    prefs.musicVolume = clampVolume(value, prefs.musicVolume);
    applyVolume();
    saveAudioPrefs(prefs);
  }

  function setSFXVolume(value) {
    prefs.sfxVolume = clampVolume(value, prefs.sfxVolume);
    applyVolume();
    saveAudioPrefs(prefs);
  }

  function setMuted(muted) {
    prefs.muted = Boolean(muted);
    applyVolume();
    saveAudioPrefs(prefs);
  }

  function toggleMuted() {
    setMuted(!prefs.muted);
  }

  function getPrefs() {
    return { ...prefs };
  }

  /**
   * Accès aux sorties du mixeur pour les sons générés à la volée
   * (musique du dojo, souffle) : ils suivent ainsi les réglages
   * de volume musique / effets et la coupure du son.
   * @returns {{ context: AudioContext, music: GainNode, sfx: GainNode } | null}
   */
  function getGraph() {
    const ctx = ensureAudioContext();
    if (!ctx) return null;
    return { context: ctx, music: musicGain, sfx: sfxGain };
  }

  function isMusicPlaying(key) {
    return currentMusic !== null && currentMusic.key === key;
  }

  /**
   * Arrête tous les sons et nettoie les ressources
   */
  function destroy() {
    if (currentMusic) {
      stopMusic({ fadeOut: 0 });
    }
    for (const track of Array.from(fadingOutTracks)) {
      try {
        track.source.stop(0);
      } catch {
        // Ignore
      }
      cleanupTrack(track);
    }

    if (audioContext) {
      audioContext.close().catch(() => {});
      audioContext = null;
      masterGain = musicGain = sfxGain = null;
    }

    isInitialized = false;
    pendingPreloads.clear();
    audioBuffers.clear();
  }

  return {
    unlockAudio,
    preload,
    preloadAll,
    playMusic,
    stopMusic,
    isMusicPlaying,
    getGraph,
    playSFX,
    setMasterVolume,
    setMusicVolume,
    setSFXVolume,
    setMuted,
    toggleMuted,
    getPrefs,
    destroy,
    get isInitialized() { return isInitialized; },
    get currentMusic() { return currentMusic ? currentMusic.key : null; }
  };
}

let audioManagerInstance = null;

export function getAudioManager() {
  if (!audioManagerInstance) {
    audioManagerInstance = createAudioManager();
  }
  return audioManagerInstance;
}

export function setupGlobalAudioUnlock() {
  const manager = getAudioManager();
  const events = ['click', 'keydown', 'touchstart', 'pointerdown'];

  const unlock = async () => {
    const running = await manager.unlockAudio();
    if (running) {
      events.forEach((evt) => document.removeEventListener(evt, unlock, true));
    }
  };

  events.forEach((evt) => document.addEventListener(evt, unlock, { capture: true, passive: true }));
}
