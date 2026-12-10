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

  tunnel: {
    background: 0x073241,
    fog: { color: 0x084150, near: 15, far: 68 },
    lighting: {
      hemisphere: { sky: 0xb9f9ff, ground: 0x457a88, intensity: 1.03 },
      directional: { color: 0xe6fff2, intensity: 0.65, position: [-9, 14, -4], shadows: false }
    },
    deck: 0x426476,
    frame: 0x213f50,
    trim: 0x71939d,
    platform: { plate: 0xb0c3cd, support: 0x476879, shine: 0xbed7e5 },
    glass: 0x8bf2f2,
    light: 0x82ffe2,
    amber: 0xffc475,
    sign: { face: '#142f3e', text: '#aafde9' },
    waterSurface: 0x358e93,
    riverbed: 0x35666a,
    caustic: 0xabffe4,
    stones: [0x41696b, 0x234d56, 0x607a72],
    reeds: [0x288e72, 0x498c74, 0x63ac7f],
    fish: [0xf8c582, 0x91ead2, 0x659aad],
    starfish: [0xee895e, 0xe9b664, 0xc481a4],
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

