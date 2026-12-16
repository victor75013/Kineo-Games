const eastLancashire = 'East Lancashire Hospitals NHS Trust';
const bath = 'Royal United Hospitals Bath NHS';

function vimeo(name, illustration, id, settings = {}) {
  return {
    name, illustration,
    source: eastLancashire,
    watch: `https://vimeo.com/${id}`,
    ...settings
  };
}

function youtube(name, illustration, id, source, settings = {}) {
  return {
    name, illustration, source,
    watch: `https://www.youtube.com/watch?v=${id}`,
    ...settings
  };
}

const landing = youtube('Réceptions de sauts', 'landing', 'DUPtaxTfHbw', bath);
const lunge = { name: 'Fentes avant', illustration: 'lunge' };

export const REHAB_PHASES = [
  {
    title: 'Activation musculaire',
    duration: '0 à 2 semaines',
    objective: 'Réveil musculaire, limitation de l’atrophie et récupération de la mobilité articulaire.',
    quadriceps: [
      vimeo('Contraction isométrique du quadriceps', 'quadriceps', '116348089', { isometric: true, showEffortMeter: true }),
      vimeo('Élévation de la jambe tendue, sans déficit d’extension active', 'straightLeg', '116348535', { showEffortMeter: true })
    ],
    'ischio-jambiers': [
      youtube('Contraction isométrique légère, si autorisée', 'hamstringIso', '845Ijqk0gjA', 'South Tees Hospitals NHS', { isometric: true, showEffortMeter: true }),
      youtube('Pression légère du talon contre le sol', 'heelPress', 'sEnNHyp9qNI', 'Roar Physiotherapy', { showEffortMeter: true })
    ]
  },
  {
    title: 'Récupération musculaire',
    duration: '2 à 6 semaines',
    objective: 'Récupération du contrôle musculaire et de la mobilité active.',
    quadriceps: [
      vimeo('Extension du genou en position assise, avec amplitude adaptée', 'kneeExtension', '116348536'),
      youtube('Mini-squats', 'miniSquat', 'wHjtPXfcklU', 'Brigham and Women’s Hospital')
    ],
    'ischio-jambiers': [
      vimeo('Flexion du genou debout sans résistance', 'standingCurl', '116355132'),
      vimeo('Pont fessier bilatéral', 'bridge', '116348540')
    ]
  },
  {
    title: 'Renforcement musculaire',
    duration: '6 à 12 semaines',
    objective: 'Récupération de la force, de l’endurance musculaire et de la stabilité du genou.',
    quadriceps: [
      youtube('Step-up (montée sur une marche)', 'stepUp', 'oEqanebIQKs', bath),
      vimeo('Squats', 'squat', '116355135')
    ],
    'ischio-jambiers': [
      youtube('Leg curl avec élastique', 'bandCurl', '_e6giiufQHk', 'Hawkes Physiotherapy'),
      vimeo('Soulevé de terre roumain léger', 'deadlift', '116355134')
    ]
  },
  {
    title: 'Renforcement avancé',
    duration: '3 à 6 mois',
    objective: 'Développement de la force, du contrôle excentrique et de la symétrie musculaire.',
    quadriceps: [
      lunge,
      youtube('Step-down avec contrôle excentrique', 'stepDown', 'gDE83dy8mNA', 'BSR Physical Therapy')
    ],
    'ischio-jambiers': [
      youtube('Soulevé de terre roumain unilatéral', 'singleDeadlift', '7RWkEhJ4VlQ', bath),
      youtube('Leg curl excentrique', 'eccentricCurl', '3yE1dRsl4IU', 'Cornell Health')
    ]
  },
  {
    title: 'Réathlétisation et retour au sport',
    duration: '6 à 12 mois ou plus',
    objective: 'Récupération de l’explosivité, de la proprioception, de la coordination et de la stabilité dynamique.',
    quadriceps: [landing, vimeo('Squat unilatéral', 'singleSquat', '116355137')],
    'ischio-jambiers': []
  }
];
