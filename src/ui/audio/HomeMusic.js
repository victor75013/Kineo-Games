/* --------------------------------------------------
   Fichier : src/ui/audio/HomeMusic.js
   Rôle    : Gestion de la musique de la page d'accueil
             - Démarrage/arrêt synchronisé avec l'affichage du HomeScreen
             - Fade in/out fluide lors des transitions
   Qui le modifie : Direction Artistique Audio / Intégrateur UI
-------------------------------------------------- */

import { getAudioManager } from '../../core/audio.js';
import { AUDIO_MANIFEST } from '../../../content/audio/manifest.js';

const HOME_MUSIC_KEY = 'music:home';

/**
 * Crée le contrôleur de musique d'accueil
 * @returns {HomeMusicController}
 */
export function createHomeMusic() {
  const audio = getAudioManager();

  /**
   * Précharge la musique d'accueil
   */
  async function preload() {
    const config = AUDIO_MANIFEST[HOME_MUSIC_KEY];
    if (config) {
      await audio.preload(HOME_MUSIC_KEY, config.url);
    }
  }

  /**
   * Démarre la musique d'accueil avec fade-in
   * @param {Object} options - Options de démarrage
   * @param {number} options.delay - Délai avant démarrage (secondes)
   * @param {number} options.fadeIn - Durée du fade-in (secondes)
   */
  function play(options = {}) {
    if (audio.isMusicPlaying(HOME_MUSIC_KEY)) return;

    const { delay = 0, fadeIn = 1.5 } = options;
    const config = AUDIO_MANIFEST[HOME_MUSIC_KEY];

    audio.playMusic(HOME_MUSIC_KEY, {
      delay,
      fadeIn,
      volume: config?.defaultVolume ?? 1.0
    });
  }

  /**
   * Arrête la musique d'accueil avec fade-out
   * @param {Object} options - Options d'arrêt
   * @param {number} options.fadeOut - Durée du fade-out (secondes)
   */
  function stop(options = {}) {
    if (!audio.isMusicPlaying(HOME_MUSIC_KEY)) return;

    const { fadeOut = 1.0 } = options;
    audio.stopMusic({ fadeOut });
  }

  /**
   * Vérifie si la musique d'accueil joue
   */
  function getIsPlaying() {
    return audio.isMusicPlaying(HOME_MUSIC_KEY);
  }

  return {
    preload,
    play,
    stop,
    getIsPlaying
  };
}
