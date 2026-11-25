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
    mortar: 0x6a5d4b,
    paving: [0xd5b594, 0xc6ab91, 0xd9bf9f, 0xbbae9c, 0xcdb099],
    grass: 0x7c973d,
    bark: 0x66513a,
    leaves: [0x376744, 0x588347, 0x7e9c4a, 0xa1b553]
  },

  player: {
    body: 0xb48138,
    pants: 0x28494b,
    head: 0xdca775,
    hair: 0x503827
  },

  obstacles: {
    low: [
      { bark: 0x725337, cut: 0xc5975a, rope: 0xf2d5a5, bindingSpacing: 0.32 },
      { bark: 0x523d2b, cut: 0xae784b, rope: 0xc09e6a, bindingSpacing: 0.39 },
      { bark: 0x8b6847, cut: 0xdbaf76, rope: 0xe0c79c, bindingSpacing: 0.27 }
    ],
    high: [
      { wood: 0x855435, stripe: 0xf2d5a5, marks: [-0.13, 0.17] },
      { wood: 0x69483b, stripe: 0xe5b285, marks: [-0.28, 0, 0.28] },
      { wood: 0x8a533e, stripe: 0xe9d2ad, marks: [-0.28, 0.31] }
    ],
    block: [
      { wood: 0x8b5739, trim: 0xaa784e, ink: 0xd6b180, mark: 'chevron' },
      { wood: 0x666448, trim: 0x938360, ink: 0xdaca9f, mark: 'cross' },
      { wood: 0xa07146, trim: 0xb38a5c, ink: 0xefe0b9, mark: 'bars' }
    ],
    barrierBolt: 0x555651,
    post: 0x533c2b
  }
};

