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
    paving: [0xdabca7, 0xd6b29f, 0xe3c7ac, 0xc6afa5, 0xdcbba5],
    grass: 0xadbfbe,
    bark: 0x66513a,
    leaves: [0x376744, 0x588347, 0x7e9c4a, 0xa1b553]
  },

  player: {
    body: 0xb48138,
    pants: 0x28494b,
    head: 0xdca775,
    hair: 0x503827
  },

  tunnel: {
    background: 0x104650,
    fog: { color: 0x104650, near: 19, far: 106 },
    lighting: {
      hemisphere: { sky: 0xd4fff5, ground: 0x497783, intensity: 1.06 },
      directional: { color: 0xf0ffec, intensity: 0.62, position: [-9, 14, -4], shadows: false }
    },
    deck: 0x577580,
    frame: 0x284954,
    trim: 0x9ca48b,
    platform: { plate: 0x9ebdc1, support: 0x3f6471, shine: 0xaaceca },
    glass: 0x9be8dd,
    light: 0xaff1df,
    amber: 0xffbd74,
    sign: { face: '#17373e', text: '#fff4da' },
    waterSurface: 0x367f83,
    riverbed: 0x78877d,
    caustic: 0xb4f5d6,
    stones: [0x566e6e, 0x385459, 0x6a8075],
    reeds: [0x3c725a, 0x4a9366, 0x76a66e],
    fish: [0xedaa58, 0x79c6b7, 0x6399b4],
    starfish: [0xe48962, 0xdfb66c, 0xbd7898],
    shark: { back: 0x466479, belly: 0xa5c3c4, eye: 0x182a36 },
    mermaids: [
      { skin: 0xc98d66, hair: 0x4c263f, clothes: 0xe58faa, tail: 0x309b8e, fin: 0x82e6c6 },
      { skin: 0x8f563e, hair: 0x28203c, clothes: 0x83dbe8, tail: 0x856ac8, fin: 0xcfa7ef }
    ],
    obstacles: {
      low: [
        { bark: 0x357887, cut: 0x1d3f51, rope: 0xf2bc69, bindingSpacing: 0.35 },
        { bark: 0x567b8d, cut: 0x274159, rope: 0x96eddf, bindingSpacing: 0.4 }
      ],
      high: [
        { wood: 0xd89545, stripe: 0x2d4556, marks: [-0.68, -0.23, 0.23, 0.68] },
        { wood: 0xb57139, stripe: 0xffde9d, marks: [-0.64, -0.22, 0.22, 0.64] }
      ],
      block: [
        { wood: 0x36637c, trim: 0x769ca9, ink: 0xffcb76, mark: 'bars' },
        { wood: 0x3f7b76, trim: 0x92bab2, ink: 0xc3ffed, mark: 'cross' }
      ],
      barrierBolt: 0xc1ded7,
      post: 0x435f72
    }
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

