export const RUNNER_WARDROBE = {
  character: [
    { name: 'Boucles', shorts: false, longSleeves: false, trim: .9, sprite: 1, haircut: 3, skin: 0x684334, hair: 0x3d291f, shirt: 0x337b7a, pants: 0x47454d },
    { name: 'Queue-de-cheval', shorts: true, longSleeves: true, trim: .75, sprite: 1, haircut: 1, skin: null, hair: 0x302723, shirt: 0x384555, pants: 0x3b3d46 },
    { name: 'Roux', shorts: true, longSleeves: false, trim: 0, sprite: 0, haircut: 0, skin: null, hair: 0xb26743, shirt: 0xd2800e, pants: 0x414049 },
    { name: 'Brun', shorts: true, longSleeves: false, trim: .85, sprite: 0, haircut: 0, skin: 0xad7350, hair: 0x382a23, shirt: 0x596144, pants: 0x505739 }
  ],
  shirt: [
    { name: 'Original', color: null },
    { name: 'Bleu ardoise', color: 0x537ea7 },
    { name: 'Vert forêt', color: 0x558053 },
    { name: 'Bordeaux', color: 0x9b515a }
  ],
  pants: [
    { name: 'Original', color: null },
    { name: 'Anthracite', color: 0x50555e },
    { name: 'Sable', color: 0xa18b69 },
    { name: 'Prune', color: 0x6f5b7b }
  ]
};

export const RUNNER_WARDROBE_LABELS = {
  shirt: 'Haut',
  pants: 'Bas'
};

const outfitKey = 'runnerOutfit';
let wardrobe;

function validIndex(item, index, fallback = 0) {
  return Number.isInteger(index) && index >= 0 && index < RUNNER_WARDROBE[item].length ? index : fallback;
}

function normalizeColors(value) {
  return { shirt: validIndex('shirt', value?.shirt), pants: validIndex('pants', value?.pants) };
}

function loadWardrobe() {
  let value;
  try {
    value = JSON.parse(localStorage.getItem(outfitKey));
  } catch {
    // Use the original outfits when storage is unavailable.
  }
  const legacy = !Array.isArray(value?.colors);
  const character = legacy ? (value?.character === 1 ? (value.profile >= 3 ? 0 : 1) : 2) :
    validIndex('character', value.character, 2);
  const colors = RUNNER_WARDROBE.character.map((_, index) =>
    normalizeColors(legacy ? (index === character ? value : null) : value.colors[index]));
  return { character, colors };
}

export function getRunnerOutfit() {
  wardrobe ??= loadWardrobe();
  const { character, colors } = wardrobe;
  return { character, ...colors[character] };
}

export function saveRunnerOutfit(selection) {
  wardrobe ??= loadWardrobe();
  const character = validIndex('character', selection.character, wardrobe.character);
  wardrobe.character = character;
  if ('shirt' in selection || 'pants' in selection) {
    wardrobe.colors[character] = normalizeColors({ ...wardrobe.colors[character], ...selection });
  }
  try {
    localStorage.setItem(outfitKey, JSON.stringify(wardrobe));
  } catch {
    // The current session still keeps the outfit when storage is unavailable.
  }
}
