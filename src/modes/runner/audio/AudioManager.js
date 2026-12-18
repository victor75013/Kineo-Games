/* --------------------------------------------------
   Fichier : src/modes/runner/audio/AudioManager.js
   Rôle    : Gestion centralisée de l'audio pour le mode Runner
   Qui le modifie : Développeur Audio / Intégrateur Sonore
-------------------------------------------------- */

const TRACK_URLS = {
  menu: new URL('../../../../assets/runner/audio/menu-music.ogg', import.meta.url).href,
  run: new URL('../../../../assets/runner/audio/run-music.ogg', import.meta.url).href,
  beach: new URL('../../../../assets/runner/audio/salou.mp3', import.meta.url).href,
  ruins: new URL('../../../../assets/runner/audio/onizuka-instrumental.mp3', import.meta.url).href,
  defeat: new URL('../../../../assets/runner/audio/defeat-music.mp3', import.meta.url).href
};

const SFX_URLS = {
  coin: new URL('../../../../assets/runner/audio/sfx/coin-gold.mp3', import.meta.url).href,
  transition: new URL('../../../../assets/runner/audio/sfx/race-transition.mp3', import.meta.url).href,
  gameOver: new URL('../../../../assets/runner/audio/sfx/game-over.mp3', import.meta.url).href,
  fallImpact: new URL('../../../../assets/runner/audio/sfx/character-fall-impact.mp3', import.meta.url).href,
  missileImpact: new URL('../../../../assets/runner/audio/sfx/ruins-missile-impact.wav', import.meta.url).href,
  ruinsWind: new URL('../../../../assets/runner/audio/sfx/ruins-wind.wav', import.meta.url).href,
  ruinsMetal: new URL('../../../../assets/runner/audio/sfx/ruins-metal.wav', import.meta.url).href,
  ruinsFire: new URL('../../../../assets/runner/audio/sfx/ruins-fire.wav', import.meta.url).href,
  beachSurf: new URL('../../../../assets/runner/audio/sfx/beach-surf.wav', import.meta.url).href,
  beachHarbor: new URL('../../../../assets/runner/audio/sfx/beach-harbor.wav', import.meta.url).href,
  beachGulls: new URL('../../../../assets/runner/audio/sfx/beach-gulls.wav', import.meta.url).href,
  jumpFemale: new URL('../../../../assets/runner/audio/sfx/jump_female.wav', import.meta.url).href,
  jumpMale: new URL('../../../../assets/runner/audio/sfx/jump_male.wav', import.meta.url).href,
  collisionFemale: new URL('../../../../assets/runner/audio/sfx/collision-female.wav', import.meta.url).href,
  collisionMale: new URL('../../../../assets/runner/audio/sfx/collision-male.wav', import.meta.url).href,
  fallWaterFemale: new URL('../../../../assets/runner/audio/sfx/fall-water-female.wav', import.meta.url).href,
  fallWaterMale: new URL('../../../../assets/runner/audio/sfx/fall-water-male.wav', import.meta.url).href,
  waterSplash: new URL('../../../../assets/runner/audio/sfx/water-splash.wav', import.meta.url).href
};

const TRACK_VOLUMES = {
  menu: 0.25,
  run: 0.4,
  beach: 0.75,
  ruins: 0.4,
  defeat: 0.4
};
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
    beach: createAudioElement(TRACK_URLS.beach),
    ruins: createAudioElement(TRACK_URLS.ruins),
    defeat: createAudioElement(TRACK_URLS.defeat)
  };
  const soundEffects = Object.fromEntries(
    Object.entries(SFX_URLS).map(([name, url]) => [name, createAudioElement(url)])
  );
  const soundEffectVolumes = {
    coin: 0.8,
    transition: 0.8,
    gameOver: 0.65,
    fallImpact: 0.60,
    missileImpact: 0.80,
    ruinsWind: 0.40,
    ruinsMetal: 0.28,
    ruinsFire: 0.48,
    beachSurf: 0.31,
    beachHarbor: 0.25,
    beachGulls: 0.24,
    jumpFemale: 0.8,
    jumpMale: 0.8,
    collisionFemale: 0.85,
    collisionMale: 0.85,
    fallWaterFemale: 0.85,
    fallWaterMale: 0.85,
    waterSplash: 0.8
  };
  let musicVolume = 1;
  let sfxVolume = 1;
  Object.entries(soundEffects).forEach(([name, audio]) => {
    audio.loop = false;
    audio.volume = soundEffectVolumes[name];
    audio.load();
  });
  const activeSoundEffects = new Set();
  const soundEffectCleanups = new Map();
  const activeSoundEffectVolumes = new Map();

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
        const progress = Math.max(0, Math.min(elapsed / duration, 1));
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
    await Promise.all(Object.entries(tracks)
      .filter(([name]) => name !== trackName)
      .map(([, audio]) => fadeVolumeIfNeeded(audio, 0)));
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

    await fadeToTrack(trackName, myToken);
    if (myToken !== transitionId) return;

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
    if (myToken === transitionId) {
      await fadeVolumeIfNeeded(nextAudio,
        isMuted ? 0 : TRACK_VOLUMES[trackName] * musicVolume);
    }
  }

  function playMenu() {
    return playTrack('menu');
  }

  function playRun(weather) {
    return playTrack(weather === 'beach' || weather === 'ruins' ? weather : 'run');
  }

  function playDefeat() {
    return playTrack('defeat');
  }

  function playSfx(name, strength = 1) {
    const template = soundEffects[name];
    if (!template) return Promise.reject(new Error(`Effet sonore Runner inconnu: ${name}`));

    const audio = template.cloneNode();
    audio.loop = false;
    const volume = template.volume * Math.max(0, Math.min(1, strength));
    audio.volume = volume * sfxVolume;
    audio.muted = isMuted;
    audio.currentTime = 0;
    activeSoundEffects.add(audio);
    activeSoundEffectVolumes.set(audio, volume);

    const cleanup = () => {
      activeSoundEffects.delete(audio);
      activeSoundEffectVolumes.delete(audio);
      soundEffectCleanups.delete(audio);
      audio.removeEventListener('ended', cleanup);
    };
    soundEffectCleanups.set(audio, cleanup);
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

  function stopSfx() {
    activeSoundEffects.forEach((audio) => {
      audio.pause();
      audio.currentTime = 0;
      soundEffectCleanups.get(audio)?.();
    });
  }

  function setMusicVolume(value) {
    musicVolume = Math.max(0, Math.min(1, Number.isFinite(value) ? value : musicVolume));
    Object.entries(tracks).forEach(([name, audio]) => {
      cancelFade(audio);
      audio.volume = targetState === 'playing' && name === targetTrack &&
        !audio.paused && !isMuted
        ? TRACK_VOLUMES[name] * musicVolume
        : 0;
    });
  }

  function setSfxVolume(value) {
    sfxVolume = Math.max(0, Math.min(1, Number.isFinite(value) ? value : sfxVolume));
    activeSoundEffectVolumes.forEach((volume, audio) => {
      audio.volume = volume * sfxVolume;
    });
  }

  async function pause() {
    stopSfx();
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

  async function stop(immediate = false) {
    stopSfx();
    if (!currentTrack && !targetTrack && targetState === 'stopped') return;

    const myToken = ++transitionId;
    targetTrack = null;
    targetState = 'stopped';
    currentTrack = null;
    pendingPlay = null;
    detachUnlockListeners();
    if (!immediate) await Promise.all(Object.values(tracks).map(audio =>
      fadeVolumeIfNeeded(audio, 0)
    ));
    else Object.values(tracks).forEach(cancelFade);
    if (myToken !== transitionId) return;
    Object.values(tracks).forEach(audio => {
      audio.pause();
      audio.currentTime = 0;
      audio.volume = 0;
    });
  }

  function setMuted(muted) {
    isMuted = Boolean(muted);
    activeSoundEffects.forEach((audio) => {
      audio.muted = isMuted;
    });
    Object.entries(tracks).forEach(([name, audio]) => {
      const targetVolume = targetState === 'playing' && name === targetTrack && !audio.paused && !isMuted
        ? TRACK_VOLUMES[name] * musicVolume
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
    stopSfx();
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
  }

  return {
    playMenu,
    playRun,
    playDefeat,
    playSfx,
    stopSfx,
    setMusicVolume,
    setSfxVolume,
    pause,
    resume,
    stop,
    setMuted,
    getMuted,
    handleUserInteraction,
    destroy
  };
}
