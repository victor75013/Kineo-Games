/* --------------------------------------------------
   Fichier : content/audio/manifest.js
   Rôle    : Manifest des assets audio (chemins relatifs à la racine)
             Déclare tous les sons disponibles pour le préchargement
   Qui le modifie : Direction Artistique Audio / Intégrateur Assets
-------------------------------------------------- */

// Structure : { [key]: { url: string, type: 'music' | 'sfx', defaultVolume?: number } }

export const AUDIO_MANIFEST = {
  // === MUSIQUES D'AMBIANCE ===
  'music:home': {
    url: './assets/runner/audio/menu-music.ogg',
    type: 'music',
    defaultVolume: 0.25
  },
  'music:runner': {
    url: './assets/audio/music/runner-theme.mp3',
    type: 'music',
    defaultVolume: 0.5
  },
  'music:coaching': {
    url: './assets/audio/music/coaching-theme.mp3',
    type: 'music',
    defaultVolume: 0.3
  },

  // === EFFETS SONORES UI ===
  'sfx:ui:click': {
    url: './assets/audio/sfx/ui/click.wav',
    type: 'sfx',
    defaultVolume: 0.6
  },
  'sfx:ui:hover': {
    url: './assets/audio/sfx/ui/hover.mp3',
    type: 'sfx',
    defaultVolume: 0.3
  },
  'sfx:ui:transition': {
    url: './assets/audio/sfx/ui/transition.mp3',
    type: 'sfx',
    defaultVolume: 0.5
  },
  'sfx:ui:menu-open': {
    url: './assets/audio/sfx/ui/menu-open.mp3',
    type: 'sfx',
    defaultVolume: 0.5
  },
  'sfx:ui:menu-close': {
    url: './assets/audio/sfx/ui/menu-close.mp3',
    type: 'sfx',
    defaultVolume: 0.5
  },

  // === EFFETS SONORES GAMEPLAY (Runner) ===
  'sfx:runner:jump': {
    url: './assets/audio/sfx/runner/jump.mp3',
    type: 'sfx',
    defaultVolume: 0.7
  },
  'sfx:runner:slide': {
    url: './assets/audio/sfx/runner/slide.mp3',
    type: 'sfx',
    defaultVolume: 0.6
  },
  'sfx:runner:coin': {
    url: './assets/audio/sfx/runner/coin.mp3',
    type: 'sfx',
    defaultVolume: 0.8
  },
  'sfx:runner:hit': {
    url: './assets/audio/sfx/runner/hit.mp3',
    type: 'sfx',
    defaultVolume: 0.7
  },
  'sfx:runner:powerup': {
    url: './assets/audio/sfx/runner/powerup.mp3',
    type: 'sfx',
    defaultVolume: 0.7
  },

  // === EFFETS SONORES GAMEPLAY (Coaching) ===
  'sfx:coaching:phase-change': {
    url: './assets/audio/sfx/coaching/phase-change.mp3',
    type: 'sfx',
    defaultVolume: 0.6
  },
  'sfx:coaching:rep-complete': {
    url: './assets/audio/sfx/coaching/rep-complete.mp3',
    type: 'sfx',
    defaultVolume: 0.7
  },
  'sfx:coaching:session-complete': {
    url: './assets/audio/sfx/coaching/session-complete.mp3',
    type: 'sfx',
    defaultVolume: 0.8
  }
};

/**
 * Extrait les URLs pour le préchargement simple
 * @returns {Record<string, string>} Objet {key: url}
 */
export function getPreloadManifest() {
  const manifest = {};
  for (const [key, config] of Object.entries(AUDIO_MANIFEST)) {
    manifest[key] = config.url;
  }
  return manifest;
}

/**
 * Filtre le manifest par type
 * @param {'music' | 'sfx'} type
 * @returns {Record<string, string>}
 */
export function getManifestByType(type) {
  const manifest = {};
  for (const [key, config] of Object.entries(AUDIO_MANIFEST)) {
    if (config.type === type) {
      manifest[key] = config.url;
    }
  }
  return manifest;
}
