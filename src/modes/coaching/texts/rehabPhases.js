export const REHAB_PHASES = [
  {
    title: 'Activation musculaire',
    duration: '0 à 2 semaines',
    objective: 'Réveil musculaire, limitation de l’atrophie et récupération de la mobilité articulaire.',
    isometricSession: true,
    quadriceps: [
      'Contraction isométrique du quadriceps.',
      'Écrasement d’une serviette sous le genou.',
      'Élévation de la jambe tendue, sans déficit d’extension active.'
    ],
    'ischio-jambiers': [
      'Contraction isométrique légère, si autorisée.',
      'Pression légère du talon contre le sol.'
    ]
  },
  {
    title: 'Récupération musculaire',
    duration: '2 à 6 semaines',
    objective: 'Récupération du contrôle musculaire et de la mobilité active.',
    quadriceps: [
      'Extension du genou en position assise, avec amplitude adaptée.',
      'Mini-squats.',
      'Transfert du poids du corps sur la jambe opérée.'
    ],
    'ischio-jambiers': [
      'Flexion du genou debout sans résistance.',
      'Pont fessier bilatéral.',
      'Flexion du genou en position allongée.'
    ]
  },
  {
    title: 'Renforcement musculaire',
    duration: '6 à 12 semaines',
    objective: 'Récupération de la force, de l’endurance musculaire et de la stabilité du genou.',
    quadriceps: [
      'Step-up (montée sur une marche).',
      'Step-down (descente d’une marche).',
      'Squats.',
      'Presse à cuisses.',
      'Leg extension avec résistance progressive.',
      'Fentes avant.'
    ],
    'ischio-jambiers': [
      'Leg curl avec élastique.',
      'Leg curl sur machine.',
      'Pont fessier unilatéral.',
      'Soulevé de terre roumain léger.'
    ]
  },
  {
    title: 'Renforcement avancé',
    duration: '3 à 6 mois',
    objective: 'Développement de la force, du contrôle excentrique et de la symétrie musculaire.',
    quadriceps: [
      'Squat unilatéral.',
      'Fentes multidirectionnelles.',
      'Squat bulgare.',
      'Step-down avec contrôle excentrique.',
      'Presse à cuisses unilatérale.'
    ],
    'ischio-jambiers': [
      'Nordic Hamstring Curl.',
      'Leg curl sur Swiss Ball.',
      'Soulevé de terre roumain unilatéral.',
      'Leg curl excentrique.',
      'Pont fessier unilatéral avec résistance.'
    ]
  },
  {
    title: 'Réathlétisation et retour au sport',
    duration: '6 à 12 mois ou plus',
    objective: 'Récupération de l’explosivité, de la proprioception, de la coordination et de la stabilité dynamique.',
    both: [
      'Sauts verticaux.',
      'Sauts horizontaux.',
      'Sauts unipodaux.',
      'Réceptions de sauts.',
      'Accélérations et décélérations.',
      'Changements de direction.',
      'Course avec obstacles.',
      'Exercices d’équilibre dynamique.'
    ]
  }
];
