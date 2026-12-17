/* --------------------------------------------------
   Fichier : src/modes/runner/config/config.js
   Rôle    : Paramètres de gameplay du mode Endless Runner
   Qui le modifie : Game Designer Runner
-------------------------------------------------- */

export const RUNNER_CONFIG = {
  lanes: [-2.5, 0, 2.5],
  speedStart: 13,
  gravity: 28,
  jumpVelocity: 10,
  slideTime: 0.7,
  slideDownwardVelocity: -18,
  slideScaleTarget: 0.4,
  slideScaleSpeed: 25,
  laneLerpSpeed: 14,

  // Gestes de cuisse : accélérations Ax/Az filtrées en g, Gy filtré en °/s.
  imuGestures: {
    sagittalMinPitchDeg: 30,
    jumpMinAxG: 0.30,
    jumpMaxDeltaYawDeg: -100,
    lateralMaxAxG: -0.75,
    lateralTriggerDeg: 20,
    lateralNeutralDeg: 8,
    neutralAxG: -0.85,
    triggerGyDps: 50,
    squatAzG: 1.0,
    kneeAxG: -0.10,
    neutralMaxGyDps: 40,
    neutralHoldMs: 20,
    peakDropG: 0.01,
    returnGyDps: -5,
    maxGestureMs: 5000,
    maxSampleGapMs: 150,
    adaptiveNeutral: {
      enabled: true,
      windowMs: 1000,
      maxRangeDeg: 2,
      maxGyroNormDps: 1.5,
      maxGyroAxisDps: 2,
      maxAccelDeltaG: 0.10,
      maxAccelNormErrorG: 0.06,
      timeConstantMs: 2000,
      maxRateDegPerSec: 2,
      maxOffsetDeg: 10
    }
  },

  // Piste
  segmentLength: 10,
  segmentCount: 14,
  trackWidth: 8,
  previewGateZ: 5.3,
  trackHeight: 0.4,
  tunnelChance: 0.15,
  tunnelEntranceWidth: 2.15,
  tunnelEntranceHeight: 2.48,
  tunnelExitSpacing: 64,
  ruinedLandscapeChance: 0.2,
  ruinedForest: { firstSection: 6, lastSection: 8, fogNear: 12, fogFar: 59 },
  cityBarrier: { minY: 0, maxY: 0.76, hx: 0.89, hz: 0.29 },
  cityImpact: { firstDelay: 3.8, minDelay: 6.5, delayVariation: 6, descent: 1.28, aftermath: 3.6 },

  // Obstacles
  spawnDistanceMin: 14,
  spawnDistanceMax: 22,
  spawnZ: -110,
  tunnelSpawnZ: -62,
  initialSpawnTimer: 20,
  despawnZ: 10,
  doubleSpawnChance: 0.4,
  archDebris: { minY: 0, maxY: 0.76, hx: 0.98, hz: 0.64 },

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
      minY: 0,
      maxY: 0.9,
      hz: 0.4,
      hx: 1.0
    },
    high: {
      barGeo: [2.2, 0.8, 0.8],
      barPosY: 1.4,
      postGeo: [0.24, 1.8, 0.84],
      postPosY: 0.9,
      postPositionsX: [-1.01, 1.01],
      minY: 1.0,
      maxY: 1.8,
      hz: 0.4,
      hx: 1.0
    },
    block: {
      geo: [2, 2.2, 1.2],
      minY: 0,
      maxY: 2.2,
      hz: 0.6,
      hx: 1.0
    }
  }
};

export function ruinedSector(section) {
  const { firstSection, lastSection } = RUNNER_CONFIG.ruinedForest;
  return section >= firstSection && section <= lastSection ? 'forest' : 'city';
}

