export const RUNNER_WARDROBE = {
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

const outfitKey = 'runnerOutfit';
let outfit;

function normalizeOutfit(value) {
  return Object.fromEntries(Object.entries(RUNNER_WARDROBE).map(([item, options]) => {
    const index = value?.[item];
    return [item, Number.isInteger(index) && index >= 0 && index < options.length ? index : 0];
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
