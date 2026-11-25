/* --------------------------------------------------
   Fichier : src/ui/audio/ClickSfx.js
   Rôle    : Gestion globale du son de clic souris pour tout le jeu
             - Précharge 'sfx:ui:click' depuis content/audio/manifest.js
             - Joue le son sur chaque clic sans impacter les autres modules
   Qui le modifie : Direction Artistique Audio / Intégrateur UI
-------------------------------------------------- */

import { getAudioManager } from '../../core/audio.js';
import { AUDIO_MANIFEST } from '../../../content/audio/manifest.js';

const CLICK_SFX_KEY = 'sfx:ui:click';

/**
 * Initialise l'écouteur global de clic souris pour jouer le SFX UI.
 * @returns {{ destroy: () => void }} Contrôleur permettant de détacher l'écouteur
 */
export function setupGlobalClickSfx() {
  const audio = getAudioManager();
  const config = AUDIO_MANIFEST[CLICK_SFX_KEY];

  if (!config) {
    console.warn(`[Audio] Clé manquante dans AUDIO_MANIFEST: ${CLICK_SFX_KEY}`);
    return { destroy: () => {} };
  }

  let isLoaded = false;
  const preloadPromise = audio.preload(CLICK_SFX_KEY, config.url).then((buffer) => {
    isLoaded = Boolean(buffer);
    return buffer;
  });

  async function handleClick() {
    await audio.unlockAudio();

    if (!isLoaded) {
      const buffer = await preloadPromise;
      if (!buffer) return;
    }

    audio.playSFX(CLICK_SFX_KEY, {
      volume: config.defaultVolume ?? 1.0
    });
  }

  document.addEventListener('click', handleClick, { capture: true, passive: true });

  return {
    destroy() {
      document.removeEventListener('click', handleClick, { capture: true });
    }
  };
}

setupGlobalClickSfx();
