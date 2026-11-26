export const RUNNER_CHARACTERS = [
  { name: 'Zayra', shorts: false, longSleeves: false, trim: .9, sprite: 1, haircut: 3, skin: 0x684334, hair: 0x3d291f, shirt: 0x337b7a, pants: 0x47454d },
  { name: 'Akira', shorts: true, longSleeves: true, trim: .75, sprite: 1, haircut: 1, skin: null, hair: 0x302723, shirt: 0x384555, pants: 0x3b3d46 },
  { name: 'Finn', shorts: true, longSleeves: false, trim: 0, sprite: 0, haircut: 0, skin: null, hair: 0xb26743, shirt: 0xd2800e, pants: 0x414049 },
  { name: 'Kairo', shorts: true, longSleeves: false, trim: .85, sprite: 0, haircut: 0, skin: 0xad7350, hair: 0x382a23, shirt: 0x596144, pants: 0x505739 }

];

const outfitKey = 'runnerOutfit';
let character;

function validCharacter(index) {
  return Number.isInteger(index) && index >= 0 && index < RUNNER_CHARACTERS.length;
}

function loadCharacter() {
  let value;
  try {
    value = JSON.parse(localStorage.getItem(outfitKey));
  } catch {
    return 2;
  }
  if (validCharacter(value)) return value;
  if (Array.isArray(value?.colors) && validCharacter(value.character)) return value.character;
  return value?.character === 1 ? (value.profile >= 3 ? 0 : 1) : 2;
}

export function getRunnerCharacter() {
  character ??= loadCharacter();
  return character;
}

export function saveRunnerCharacter(index) {
  if (!validCharacter(index)) return;
  character = index;
  try {
    localStorage.setItem(outfitKey, JSON.stringify(character));
  } catch {
    // Keep the selection for this session if storage is unavailable.
  }
}
