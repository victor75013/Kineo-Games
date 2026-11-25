/* --------------------------------------------------
   Fichier : src/modes/runner/audio/AudioManager.js
   Rôle    : Gestion centralisée de l'audio pour le mode Runner
   Qui le modifie : Développeur Audio / Intégrateur Sonore
-------------------------------------------------- */

const TRACK_URLS = {
  menu: new URL('../../../../assets/runner/audio/menu-music.ogg', import.meta.url).href,
  run: new URL('../../../../assets/runner/audio/run-music.ogg', import.meta.url).href
};

const DEFAULT_VOLUME = 0.4;
const FADE_DURATION = 1000; // ms

function createAudioElement(url) {
  const audio = new Audio(url);
  audio.loop = true;
  audio.volume = 0;
  audio.preload = 'auto';
  return audio;
}

export function createAudioManager() {
  const tracks = {
    menu: createAudioElement(TRACK_URLS.menu),
    run: createAudioElement(TRACK_URLS.run)
  };

  // Annulation propre des fades concurrents par élément audio
  const activeFades = new Map();

  let currentTrack = null;
  let targetTrack = null;
  let targetState = 'stopped'; // 'playing' | 'paused' | 'stopped'
  let transitionId = 0;
  let isMuted = false;
  let pendingPlay = null;
  let unlockListenersAttached = false;

  function cancelFade(audio) {
    const active = activeFades.get(audio);
    if (!active) return;
    cancelAnimationFrame(active.rafId);
    activeFades.delete(audio);
    active.resolve(false);
  }

  function fadeVolume(audio, targetVolume, duration = FADE_DURATION) {
    cancelFade(audio);

    const clampedTarget = Math.max(0, Math.min(1, targetVolume));
    if (duration <= 0) {
      audio.volume = clampedTarget;
      return Promise.resolve(true);
    }

    return new Promise((resolve) => {
      const startVolume = audio.volume;
      const startTime = performance.now();

      function step(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        audio.volume = startVolume + (clampedTarget - startVolume) * eased;

        if (progress < 1) {
          const rafId = requestAnimationFrame(step);
          activeFades.set(audio, { rafId, resolve });
        } else {
          audio.volume = clampedTarget;
          activeFades.delete(audio);
          resolve(true);
        }
      }

      const rafId = requestAnimationFrame(step);
      activeFades.set(audio, { rafId, resolve });
    });
  }

  function attachUnlockListeners() {
    if (unlockListenersAttached) return;
    unlockListenersAttached = true;

    const onGesture = () => {
      handleUserInteraction();
    };
    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });
    attachUnlockListeners.cleanup = () => {
      window.removeEventListener('pointerdown', onGesture, true);
      window.removeEventListener('keydown', onGesture, true);
      unlockListenersAttached = false;
    };
  }

  function detachUnlockListeners() {
    if (attachUnlockListeners.cleanup) {
      attachUnlockListeners.cleanup();
      attachUnlockListeners.cleanup = null;
    }
  }

  async function playTrack(trackName) {
    // Idempotent : déjà en lecture (ou en transition vers) cette piste
    if (targetTrack === trackName && targetState === 'playing') return;

    const myToken = ++transitionId;
    const wasPaused = targetState === 'paused';
    targetTrack = trackName;
    targetState = 'playing';
    pendingPlay = null;

    // Fade-out puis arrêt de l'ancienne piste si différente
    if (currentTrack && currentTrack !== trackName) {
      const prevAudio = tracks[currentTrack];
      if (!prevAudio.paused) {
        await fadeVolume(prevAudio, 0);
        if (myToken !== transitionId) return;
        prevAudio.pause();
      }
      prevAudio.currentTime = 0;
    }

    if (myToken !== transitionId) return;

    const nextAudio = tracks[trackName];
    const shouldReset = currentTrack !== trackName || wasPaused;
    currentTrack = trackName;

    if (shouldReset) {
      nextAudio.currentTime = 0;
      nextAudio.volume = 0;
    }

    try {
      await nextAudio.play();
    } catch {
      if (myToken !== transitionId) return;
      pendingPlay = trackName;
      attachUnlockListeners();
      return;
    }

    if (myToken !== transitionId) return;

    if (!isMuted) {
      await fadeVolume(nextAudio, DEFAULT_VOLUME);
    } else {
      nextAudio.volume = 0;
    }
  }

  function playMenu() {
    return playTrack('menu');
  }

  function playRun() {
    return playTrack('run');
  }

  async function pause() {
    if (!currentTrack || targetState !== 'playing') return;

    const myToken = ++transitionId;
    targetState = 'paused';
    pendingPlay = null;

    const audio = tracks[currentTrack];
    if (!audio.paused) {
      await fadeVolume(audio, 0);
      if (myToken !== transitionId) return;
      audio.pause();
    }
  }

  async function resume() {
    if (!currentTrack || targetState !== 'paused') return;

    const myToken = ++transitionId;
    targetState = 'playing';
    const audio = tracks[currentTrack];

    try {
      await audio.play();
    } catch {
      if (myToken !== transitionId) return;
      pendingPlay = currentTrack;
      attachUnlockListeners();
      return;
    }

    if (myToken !== transitionId) return;

    if (!isMuted) {
      await fadeVolume(audio, DEFAULT_VOLUME);
    } else {
      audio.volume = 0;
    }
  }

  async function stop() {
    if (!currentTrack && targetState === 'stopped') return;

    const myToken = ++transitionId;
    const trackToStop = currentTrack;
    targetTrack = null;
    targetState = 'stopped';
    pendingPlay = null;

    if (!trackToStop) return;

    const audio = tracks[trackToStop];
    if (!audio.paused) {
      await fadeVolume(audio, 0);
      if (myToken !== transitionId) return;
      audio.pause();
    }

    audio.currentTime = 0;
    audio.volume = 0;
    if (currentTrack === trackToStop) {
      currentTrack = null;
    }
  }

  function setMuted(muted) {
    isMuted = Boolean(muted);
    if (!currentTrack) return;

    const audio = tracks[currentTrack];
    if (targetState === 'playing' && !audio.paused) {
      fadeVolume(audio, isMuted ? 0 : DEFAULT_VOLUME);
    } else if (isMuted) {
      cancelFade(audio);
      audio.volume = 0;
    }
  }

  function getMuted() {
    return isMuted;
  }

  async function handleUserInteraction() {
    if (!pendingPlay || targetState !== 'playing' || targetTrack !== pendingPlay) {
      detachUnlockListeners();
      return;
    }

    const trackName = pendingPlay;
    const myToken = transitionId;
    const audio = tracks[trackName];

    try {
      await audio.play();
      if (myToken !== transitionId) return;
      pendingPlay = null;
      detachUnlockListeners();
      if (!isMuted) {
        await fadeVolume(audio, DEFAULT_VOLUME);
      } else {
        audio.volume = 0;
      }
    } catch {
      // Toujours bloqué, on garde le listener actif pour le prochain geste
    }
  }

  function destroy() {
    ++transitionId;
    detachUnlockListeners();
    pendingPlay = null;
    currentTrack = null;
    targetTrack = null;
    targetState = 'stopped';

    Object.values(tracks).forEach((audio) => {
      cancelFade(audio);
      audio.pause();
      audio.src = '';
    });
  }

  return {
    playMenu,
    playRun,
    pause,
    resume,
    stop,
    setMuted,
    getMuted,
    handleUserInteraction,
    destroy
  };
}
