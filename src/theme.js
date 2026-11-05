// ============================================================
//  THÈME VISUEL (DA) — couleurs et ambiance de la scène 3D.
//  Les couleurs de l'interface (menus, boutons) sont dans styles/theme.css.
//  Les formes (tailles des boîtes, sphères...) restent dans src/gameplay/
//  car elles sont liées aux hitboxes.
// ============================================================

export const THEME = {
  scene: {
    runnerBackground: 0x8ec9ff,
    coachingBackground: 0xe8d5b5,
    fog: { color: 0x8ec9ff, near: 30, far: 110 },
    hemisphereLight: { sky: 0xffffff, ground: 0x445566, intensity: 0.9 },
    sunLight: { color: 0xffffff, intensity: 0.8, position: [5, 10, 5] }
  },

  track: {
    floorA: 0x555a66,
    floorB: 0x484d58,
    line: 0xdddddd,
    pillar: 0x8a7a68
  },

  player: {
    body: 0x2ecc71,
    head: 0xffe0b2
  },

  obstacles: {
    low: 0xe53935,
    high: 0xff7043,
    block: 0xb71c1c,
    post: 0x666666
  },

  coaching: {
    body: 0x3f7f70,
    head: 0xffd5b5
  }
};
