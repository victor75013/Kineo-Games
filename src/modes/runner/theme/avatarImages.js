export const RUNNER_AVATAR_IMAGES = {
  run: ['runner-run.png', 'runner-woman-run.png'],
  appearance: ['runner-appearance-turn.png', 'runner-woman-appearance.png'],
  appearanceMedium: ['runner-appearance-medium.png', 'runner-woman-appearance-medium.png'],
  jump: ['runner-jump.png', 'runner-woman-jump.png'],
  sidestep: ['runner-sidestep.png', 'runner-woman-sidestep.png'],
  slide: ['runner-slide.png', 'runner-woman-slide.png'],
  slideAtlas: ['runner-slide-frames.png', 'runner-woman-slide-frames.png'],
  low: ['runner-crash.png', 'runner-woman-crash-log.png'],
  high: ['runner-crash-barrier.png', 'runner-woman-crash-barrier.png'],
  block: ['runner-crash-crates-bent.png', 'runner-woman-crash-crates.png']
};

export const RUNNER_HAIR_SHEETS = {
  classic: 'runner-hair-classic.png',
  textured: 'runner-hair-textured.png'
};

const hairStyles = [
  null,
  { sheet: 'classic', row: 1, light: 0.28, front: [0.52, 0.305, 0.154, 0.135], back: [0.5, 0.39, 0.155, 0.145] },
  { sheet: 'classic', row: 0, light: 0.28, front: [0.55, 0.29, 0.18, 0.15], back: [0.5, 0.46, 0.18, 0.17] },
  { sheet: 'textured', row: 0, light: 0.155, front: [0.5, 0.365, 0.158, 0.153], back: [0.5, 0.445, 0.153, 0.173] },
  { sheet: 'textured', row: 1, light: 0.19, front: [0.52, 0.355, 0.157, 0.152], back: [0.51, 0.44, 0.157, 0.158] }
];

export function getRunnerHairLayer(haircut, front) {
  const style = hairStyles[haircut];
  if (!style) return null;
  const [x, y, width, height] = front ? style.front : style.back;
  const column = front ? 0 : 0.5;
  const row = style.row === 0 ? 0.5 : 0;
  return {
    sheet: style.sheet,
    placement: [column + x / 2, row + (1 - y) / 2, width, height],
    tile: [column, row, style.light]
  };
}

const headCenters = {
  run: [[0.50, 0.895], [0.50, 0.895], [0.50, 0.895], [0.51, 0.895]],
  appearance: [[0.50, 0.915], [0.50, 0.915], [0.51, 0.895], [0.50, 0.895]],
  jump: [[0.49, 0.90], [0.50, 0.90], [0.50, 0.84], [0.51, 0.89]],
  sidestep: [[0.51, 0.90], [0.55, 0.90], [0.52, 0.89], [0.51, 0.90]],
  slide: [[0.43, 0.70]],
  slideAtlas: [[0.54, 0.77], [0.48, 0.71], [0.49, 0.75], [0.46, 0.75]],
  low: [[0.46, 0.88], [0.43, 0.81], [0.38, 0.70], [0.48, 0.60]],
  high: [[0.51, 0.79], [0.45, 0.73], [0.46, 0.65], [0.47, 0.22]],
  block: [[0.50, 0.92], [0.51, 0.84], [0.49, 0.81], [0.51, 0.76]]
};

const womanAppearanceHeads = [[0.48, 0.91], [0.49, 0.915], [0.50, 0.89], [0.50, 0.885]];

export function getRunnerHeadBounds(sprite, frame, character) {
  const key = sprite === 'appearanceMedium' ? 'appearance' : sprite;
  const centers = character === 1 && key === 'appearance' ? womanAppearanceHeads : headCenters[key];
  const [x, y] = centers[sprite === 'slide' ? 0 : frame];
  const closeUp = sprite === 'slide' || sprite === 'slideAtlas' || sprite === 'high' && frame === 3;
  return [x, y, closeUp ? 0.10 : 0.079, closeUp ? 0.092 : 0.073];
}
