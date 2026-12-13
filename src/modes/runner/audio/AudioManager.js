/* --------------------------------------------------
   Fichier : src/modes/runner/audio/AudioManager.js
   Rôle    : Gestion centralisée de l'audio pour le mode Runner
   Qui le modifie : Développeur Audio / Intégrateur Sonore
-------------------------------------------------- */

const TRACK_URLS = {
  menu: new URL('../../../../assets/runner/audio/menu-music.ogg', import.meta.url).href,
  run: new URL('../../../../assets/runner/audio/run-music.ogg', import.meta.url).href,
  defeat: new URL('../../../../assets/runner/audio/defeat-music.mp3', import.meta.url).href
};

const SFX_URLS = {
  coin: new URL('../../../../assets/runner/audio/sfx/coin-gold.mp3', import.meta.url).href,
  transition: new URL('../../../../assets/runner/audio/sfx/race-transition.mp3', import.meta.url).href,
  gameOver: new URL('../../../../assets/runner/audio/sfx/game-over.mp3', import.meta.url).href,
  fallImpact: new URL('../../../../assets/runner/audio/sfx/character-fall-impact.mp3', import.meta.url).href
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
    run: createAudioElement(TRACK_URLS.run),
    defeat: createAudioElement(TRACK_URLS.defeat)
  };
  const soundEffects = Object.fromEntries(
    Object.entries(SFX_URLS).map(([name, url]) => [name, createAudioElement(url)])
  );
  const soundEffectVolumes = {
    coin: 0.8,
    transition: 0.8,
    gameOver: 0.65,
    fallImpact: 0.60
  };
  Object.entries(soundEffects).forEach(([name, audio]) => {
    audio.loop = false;
    audio.volume = soundEffectVolumes[name];
    audio.load();
  });
  const activeSoundEffects = new Set();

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

  function fadeVolumeIfNeeded(audio, targetVolume) {
    if (!activeFades.has(audio) &&
        (audio.volume === targetVolume || (audio.paused && targetVolume === 0))) {
      audio.volume = targetVolume;
      return Promise.resolve(true);
    }
    return fadeVolume(audio, targetVolume);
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

  async function fadeToTrack(trackName, myToken) {
    await Promise.all(Object.entries(tracks).map(([name, audio]) =>
      fadeVolumeIfNeeded(audio, name === trackName && !isMuted ? DEFAULT_VOLUME : 0)
    ));
    if (myToken !== transitionId) return;

    Object.entries(tracks).forEach(([name, audio]) => {
      if (name === trackName) return;
      audio.pause();
      audio.currentTime = 0;
      audio.volume = 0;
    });
  }

  async function playTrack(trackName) {
    const nextAudio = tracks[trackName];
    if (!nextAudio) throw new Error(`Piste Runner inconnue: ${trackName}`);
    if (targetTrack === trackName && targetState === 'playing' &&
        currentTrack === trackName && !nextAudio.paused) return;

    const previousTarget = targetTrack;
    const wasPlayingTarget = targetState === 'playing';
    const shouldReset = currentTrack !== trackName && !(previousTarget === trackName && wasPlayingTarget);
    const myToken = ++transitionId;
    detachUnlockListeners();
    targetTrack = trackName;
    targetState = 'playing';
    pendingPlay = null;

    if (shouldReset) {
      nextAudio.currentTime = 0;
      nextAudio.volume = 0;
    }

    try {
      if (nextAudio.paused) await nextAudio.play();
    } catch (error) {
      if (myToken !== transitionId) return;
      console.warn(`[Runner Audio] Impossible de lire la piste "${trackName}".`, error);
      pendingPlay = trackName;
      attachUnlockListeners();
      return;
    }

    if (myToken !== transitionId) {
      if (targetTrack !== trackName || targetState !== 'playing') nextAudio.pause();
      return;
    }

    currentTrack = trackName;
    await fadeToTrack(trackName, myToken);
  }

  function playMenu() {
    return playTrack('menu');
  }

  function playRun() {
    return playTrack('run');
  }

  function playDefeat() {
    return playTrack('defeat');
  }

  function playSfx(name) {
    const template = soundEffects[name];
    if (!template) return Promise.reject(new Error(`Effet sonore Runner inconnu: ${name}`));

    const audio = template.cloneNode();
    audio.loop = false;
    audio.volume = template.volume;
    audio.muted = isMuted;
    audio.currentTime = 0;
    activeSoundEffects.add(audio);

    const cleanup = () => {
      activeSoundEffects.delete(audio);
      audio.removeEventListener('ended', cleanup);
    };
    audio.addEventListener('ended', cleanup, { once: true });

    try {
      return Promise.resolve(audio.play()).catch(error => {
        cleanup();
        throw error;
      });
    } catch (error) {
      cleanup();
      return Promise.reject(error);
    }
  }

  async function pause() {
    if (!targetTrack || targetState !== 'playing') return;

    const myToken = ++transitionId;
    targetState = 'paused';
    pendingPlay = null;
    detachUnlockListeners();
    await Promise.all(Object.values(tracks).map(audio =>
      fadeVolumeIfNeeded(audio, 0)
    ));
    if (myToken !== transitionId) return;
    Object.entries(tracks).forEach(([name, audio]) => {
      audio.pause();
      audio.volume = 0;
      if (name !== targetTrack) audio.currentTime = 0;
    });
  }

  function resume() {
    if (!targetTrack || targetState !== 'paused') return Promise.resolve();
    return playTrack(targetTrack);
  }

  async function stop() {
    if (!currentTrack && !targetTrack && targetState === 'stopped') return;

    const myToken = ++transitionId;
    targetTrack = null;
    targetState = 'stopped';
    pendingPlay = null;
    detachUnlockListeners();
    await Promise.all(Object.values(tracks).map(audio =>
      fadeVolumeIfNeeded(audio, 0)
    ));
    if (myToken !== transitionId) return;
    Object.values(tracks).forEach(audio => {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = 0;
    });
    currentTrack = null;
  }

  function setMuted(muted) {
    isMuted = Boolean(muted);
    activeSoundEffects.forEach((audio) => {
      audio.muted = isMuted;
    });
    Object.entries(tracks).forEach(([name, audio]) => {
      const targetVolume = targetState === 'playing' && name === targetTrack && !audio.paused && !isMuted
        ? DEFAULT_VOLUME
        : 0;
      fadeVolumeIfNeeded(audio, targetVolume);
    });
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
      if (myToken !== transitionId) {
        if (targetTrack !== trackName || targetState !== 'playing') audio.pause();
        return;
      }
      pendingPlay = null;
      detachUnlockListeners();
      currentTrack = trackName;
      await fadeToTrack(trackName, myToken);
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
    Object.values(soundEffects).forEach((audio) => {
      audio.pause();
      audio.src = '';
    });
    activeSoundEffects.forEach((audio) => {
      audio.pause();
      audio.src = '';
    });
    activeSoundEffects.clear();
  }

  return {
    playMenu,
    playRun,
    playDefeat,
    playSfx,
    pause,
    resume,
    stop,
    setMuted,
    getMuted,
    handleUserInteraction,
    destroy
  };
}
