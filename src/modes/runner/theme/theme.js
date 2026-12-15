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

  ruins: {
    impact: { core: 0xffedbd, flame: 0xee7335, trail: 0xb98670, soot: 0x3e3740, shell: 0x44424a },
    sky: 'ruins',
    background: 0x594a54,
    fog: { color: 0x5f515b, near: 19, far: 98 },
    lighting: {
      hemisphere: { sky: 0xd4cdd5, ground: 0x454047, intensity: 0.96 },
      directional: { color: 0xffc898, intensity: 0.83, position: [-20, 15, -24] }
    },
    horizon: {
      sky: [0x815b56, 0xb97e62, 0x514550, 0x252631],
      glow: [0xefac73, 0xffdda7], smoke: [0x352e39, 0x76636a],
      hills: 0x796872, skyline: 0x463f4b
    },
    track: {
      ground: 0x747174, crack: 0x211c23, crackEdge: 0x514641
    },
    city: {
      concrete: [0x777174, 0x92847d, 0x6a656a, 0x9b9088],
      brick: [0x68504e, 0x795853, 0x61545b, 0x8a6c5e],
      asphalt: 0x51474a, steel: 0x413b41, glass: 0x37434e, interior: 0x302b33,
      windows: [0xb45131, 0xdd793e, 0x80362b], rubble: [0x6c656a, 0x8c7d75, 0x4c464e],
      marking: 0x9a8b7b, rust: [0x694540, 0x7d5441, 0x555054], tire: 0x211f25,
      tailLight: 0x781f28, lamp: 0xa99984,
      storefront: [0x9e7767, 0xab8980, 0x626a61], warehouse: [0x62545b, 0x82746f, 0x8c584d],
      office: [0x747b83, 0x536371, 0x8c8787], glassShards: [0x42545f, 0x626c74, 0x37434d],
      exposedBrick: 0x845d52, shutters: 0x474348, signage: 0xbba27c
    },
    forest: {
      soil: [0x453936, 0x594945, 0x644d42], ash: [0x7d706d, 0x5d5657, 0x927c70],
      bark: [0x2a242b, 0x443335, 0x54403b], split: 0xa37757,
      needles: [0x39362f, 0x54503b, 0x6a4839], scorched: 0x31282c,
      haze: 0x675252
    },
    obstacles: {
      steel: 0x4b4349, rust: [0x75554a, 0x986346], paint: 0xb9986c,
      charredDeck: 0x6d5451, brace: 0x494048
    },
    stone: [0x846b61, 0xa08472, 0x60504d, 0xb09884, 0x71605a],
    timber: [0x392726, 0x48342e, 0x6a4839],
    roof: [0x7c4138, 0x925847, 0x563832],
    cloth: [0x76504d, 0x5d6866, 0x806758],
    skin: 0xab8b78,
    animal: [0x403631, 0x8d7b6f],
    fire: { edge: 0xfb4823, glow: 0xffa636, core: 0xffe6a2, smoke: 0x30252d, light: 0xff9254 },
    tunnel: {
      background: 0x541724,
      fog: { color: 0x6f1b2b, near: 10, far: 76 },
      lighting: {
        hemisphere: { sky: 0xffa5a2, ground: 0x633244, intensity: 0.94 },
        directional: { color: 0xffad81, intensity: 0.66, position: [-9, 14, -4], shadows: false }
      },
      waterSurface: 0xac2236, caustic: 0xe96563, glass: 0xe67a7b, deck: 0x71616a,
      crack: 0x49252e, crackEdge: 0xd3918c,
      entrance: ['#311720', '#681d2a', '#b94847'], exit: ['#513442', '#cb745a', '#92625c']
    }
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

