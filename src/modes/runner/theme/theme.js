/* --------------------------------------------------
   Fichier : src/modes/runner/theme/theme.js
   Rôle    : Couleurs et esthétique 3D du mode Endless Runner
   Qui le modifie : Direction Artistique 3D Runner
-------------------------------------------------- */

export const RUNNER_THEME = {
  background: 0x91d5cd,

  fog: {
    color: 0x91d5cd,
    near: 24,
    far: 110
  },

  track: {
    mortar: 0x75634d,
    paving: [0xd9aa74, 0xe5bc84, 0xc79765, 0xdbc394],
    grass: 0x7c973d,
    bark: 0x66513a,
    leaves: [0x376744, 0x588347, 0x7e9c4a, 0xa1b553],
    arch: 0x788678
  },

  player: {
    body: 0xb48138,
    pants: 0x28494b,
    head: 0xdca775,
    hair: 0x503827
  },

  obstacles: {
    low: 0x99502d,
    high: 0xba6336,
    block: 0x8b5739,
    post: 0x533c2b,
    stripe: 0xf2d5a5
  }
};

