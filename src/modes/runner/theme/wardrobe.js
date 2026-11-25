const skinProfiles = [
  { label: 'Naturelle', legacyIndex: 0, color: null, swatch: 0xc59369, cuts: [0, 1, 2] },
  { label: 'Mate', legacyIndex: 2, color: 0xad7350, cuts: [0, 4, 3] },
  { label: 'Foncée', legacyIndex: 3, color: 0x684334, cuts: [0, 4, 3] }
];
const haircutNames = ['Courte', 'Attachée', 'Mi-longue', 'Afro', 'Locs'];

export const RUNNER_WARDROBE = {
  character: [
    { name: 'Homme' },
    { name: 'Femme' }
  ],
  profile: skinProfiles.flatMap(({ label, legacyIndex, color, swatch, cuts }) =>
    cuts.map(haircut => ({
      name: `${label} · ${haircutNames[haircut]}`, legacyIndex, color, swatch, haircut
    }))
  ),
  hair: [
    { name: 'Châtain', color: null, swatch: 0x654629 },
    { name: 'Noir', color: 0x29262a },
    { name: 'Blond', color: 0xc4a46b },
    { name: 'Roux', color: 0xb26743 }
  ],
  shirt: [
    { name: 'Ocre', color: null },
    { name: 'Bleu ardoise', color: 0x537ea7 },
    { name: 'Vert forêt', color: 0x558053 },
    { name: 'Bordeaux', color: 0x9b515a }
  ],
  pants: [
    { name: 'Bleu-vert', color: null },
    { name: 'Anthracite', color: 0x50555e },
    { name: 'Sable', color: 0xa18b69 },
    { name: 'Prune', color: 0x6f5b7b }
  ]
};

export const RUNNER_WARDROBE_LABELS = {
  character: 'Personnage',
  hair: 'Cheveux',
  shirt: 'Haut',
  pants: 'Pantalon'
};

const outfitKey = 'runnerOutfit';
let outfit;

function normalizeOutfit(value) {
  const legacySkin = value?.skin === 2 || value?.skin === 3 ? value.skin : 0;
  const legacyProfile = RUNNER_WARDROBE.profile.findIndex(option =>
    option.legacyIndex === legacySkin && option.haircut === value?.haircut);
  return Object.fromEntries(Object.entries(RUNNER_WARDROBE).map(([item, options]) => {
    const index = value?.[item];
    const fallback = item === 'profile' ?
      (legacyProfile >= 0 ? legacyProfile : options.findIndex(option => option.legacyIndex === legacySkin)) : 0;
    return [item, Number.isInteger(index) && index >= 0 && index < options.length ? index : fallback];
  }));
}

export function getRunnerOutfit() {
  if (!outfit) {
    try {
      outfit = normalizeOutfit(JSON.parse(localStorage.getItem(outfitKey)));
    } catch {
      outfit = normalizeOutfit(null);
    }
  }
  return { ...outfit };
}

export function saveRunnerOutfit(selection) {
  outfit = normalizeOutfit(selection);
  try {
    localStorage.setItem(outfitKey, JSON.stringify(outfit));
  } catch {
    // The current session still keeps the outfit when storage is unavailable.
  }
}
