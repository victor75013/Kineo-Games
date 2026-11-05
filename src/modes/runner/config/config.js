/* --------------------------------------------------
   Fichier : src/modes/runner/config/config.js
   Rôle    : Paramètres de gameplay du mode Endless Runner
   Qui le modifie : Game Designer Runner
-------------------------------------------------- */

export const RUNNER_CONFIG = {
  lanes: [-2.5, 0, 2.5],
  speedStart: 14,
  speedMax: 45,
  speedGain: 0.35,
  gravity: 28,
  jumpVelocity: 10,
  slideTime: 0.7,
  slideDownwardVelocity: -18,
  slideScaleTarget: 0.4,
  slideScaleSpeed: 25,
  laneLerpSpeed: 14,
  bobbingFrequency: 14,
  bobbingAmplitude: 0.08,

  // Piste
  segmentLength: 10,
  segmentCount: 14,
  trackWidth: 8,
  trackHeight: 0.4,
  linePositionsX: [-1.25, 1.25],
  pillarPositionsX: [-5.5, 5.5],

  // Obstacles
  spawnDistanceMin: 14,
  spawnDistanceMax: 22,
  spawnZ: -110,
  initialSpawnTimer: 20,
  despawnZ: 10,
  doubleSpawnChance: 0.4,

  // Dimensions & boîtes de collision du joueur
  player: {
    height: 1.7,
    halfWidth: 0.35,
    halfDepth: 0.4,
    bodyDimensions: [0.8, 1.2, 0.8],
    bodyPositionY: 0.6,
    headRadius: 0.3,
    headSegments: 16,
    headPositionY: 1.4
  },

  // Dimensions des obstacles
  obstacles: {
    low: {
      geo: [2, 0.9, 0.8],
      posY: 0.45,
      minY: 0,
      maxY: 0.9,
      hz: 0.4,
      hx: 1.0
    },
    high: {
      barGeo: [2.2, 0.8, 0.8],
      barPosY: 1.4,
      postGeo: [0.15, 1.8, 0.15],
      postPosY: 0.9,
      postPositionsX: [-1.05, 1.05],
      minY: 1.0,
      maxY: 1.8,
      hz: 0.4,
      hx: 1.0
    },
    block: {
      geo: [2, 2.2, 1.2],
      posY: 1.1,
      minY: 0,
      maxY: 2.2,
      hz: 0.6,
      hx: 1.0
    }
  }
};

