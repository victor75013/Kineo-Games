import { batch, tint } from './ArchGeometry.js';

const tiers = [
  { y: 0.33, span: 0.275, droop: 0.51, boughs: 9 },
  { y: 0.54, span: 0.235, droop: 0.49, boughs: 9 },
  { y: 0.68, span: 0.189, droop: 0.55, boughs: 8 },
  { y: 0.80, span: 0.139, droop: 0.61, boughs: 7 },
  { y: 0.91, span: 0.085, droop: 0.72, boughs: 6 },
  { y: 1.01, span: 0.048, droop: 1.82, boughs: 5 }
];
const branchRows = [
  [0, 0.045], [0.27, 0.225], [0.50, 0.268], [0.67, 0.191], [0.82, 0.13], [1, 0]
];
const greens = [0x294e4a, 0x346458, 0x457764, 0x527f69];
const powder = 0xe9f1f5;
const packedSnow = 0xa2bdcc;

export function createWinterFir(variant) {
  const tree = batch();
  const ornaments = [];
  let seed = 1279 + variant * 7529;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  for (const [level, tier] of tiers.entries()) {
    const turn = level * 0.71 + variant * 0.89;
    for (let branch = 0; branch < tier.boughs; branch++) {
      const angle = turn + branch * Math.PI * 2 / tier.boughs + (random() - 0.5) * 0.14;
      const forwardX = Math.cos(angle), forwardZ = Math.sin(angle);
      const reach = tier.span * (0.85 + random() * 0.25) * (variant ? 0.94 : 1);
      const base = tier.y + (random() - 0.5) * 0.033;
      const sag = tier.droop + (random() - 0.5) * 0.18;
      const curved = (random() - 0.5) * 0.21;
      const shade = greens[(level + branch + variant) % greens.length];
      const snowDepth = 0.009 + reach * (0.047 + random() * 0.035);
      const tip = 0.69 + random() * 0.21;

      function position(distance, lateral, lift = 0, underside = false) {
        const spread = lateral + curved * distance * distance;
        const arc = reach * (distance * distance * (0.06 - sag) + 0.07 * Math.sin(distance * Math.PI));
        const fold = reach * (0.37 * Math.abs(lateral) + (underside ? 0.26 * Math.sin(distance * Math.PI) : 0));
        return [forwardX * reach * distance - forwardZ * reach * spread,
          base + arc - fold + lift, forwardZ * reach * distance + forwardX * reach * spread];
      }

      for (let row = 1; row < branchRows.length; row++) {
        const [start, startWidth] = branchRows[row - 1];
        const [end, endWidth] = branchRows[row];
        for (const side of [-1, 1]) {
          const shoulder = position(start, side * startWidth);
          const edge = position(end, side * endWidth);
          const spine = position(start, 0);
          const vein = position(end, 0);
          const rim = tint(shade, 0.7 + random() * 0.25);
          const light = tint(shade, 0.96 + random() * 0.25);
          const dark = tint(shade, 0.58);
          tree.quad(shoulder, edge, vein, spine, rim, light);
          tree.quad(edge, shoulder, position(start, 0, 0, true), position(end, 0, 0, true), rim, dark);
          if (row === 1 || row === branchRows.length - 1) continue;
          // Pointed sprays extend from the shoulder and catch light along the spine.
          for (let sprig = 0; sprig < 2; sprig++) {
            const distance = start + (end - start) * sprig * 0.52;
            const width = side * (0.105 + startWidth * (0.76 + random() * 0.27));
            const anchor = position(distance, side * startWidth * 0.64);
            const needleTip = position(distance + 0.15 + random() * 0.14, width, -reach * 0.045);
            const fold = position(distance + 0.10, width * 0.64, reach * 0.035);
            const root = position(distance + 0.16, side * startWidth * 0.49, -reach * 0.028);
            tree.triangle(anchor, needleTip, fold, rim, light, tint(shade, 1.19));
            tree.triangle(fold, needleTip, root, light, rim, dark);
          }
        }
      }

      // Thick moulded caps hug the bough and leave the outer needles exposed.
      if ((branch + level * 2 + variant) % 7 !== 1) {
        const ledge = 0.48 + random() * 0.22;
        const snowRows = [[0.10, 0.07], [0.30, 0.164], [ledge, 0.157], [tip, 0.034]];
        const lean = (random() - 0.5) * 0.11;
        for (let row = 1; row < snowRows.length; row++) {
          const [start, startWidth] = snowRows[row - 1];
          const [end, endWidth] = snowRows[row];
          const rise = row === 1 ? 0.46 : 0.96;
          const nextRise = row === snowRows.length - 1 ? 0.28 : 0.96;
          const top = tint(powder, 1.04 - row * 0.02);
          const lip = tint(packedSnow, 0.9 + random() * 0.17);
          for (const side of [-1, 1]) {
            const shoulder = position(start, lean + side * startWidth, snowDepth * rise * 0.55);
            const edge = position(end, lean + side * endWidth, snowDepth * nextRise * 0.51);
            tree.quad(shoulder, edge, position(end, lean, snowDepth * nextRise),
              position(start, lean, snowDepth * rise), lip, top);
            tree.quad(edge, shoulder, position(start, lean + side * startWidth, 0.001),
              position(end, lean + side * endWidth, 0.001), lip);
          }
        }
      }

      if (level < 4 && branch % 3 === (level + variant) % 3) {
        ornaments.push(position(0.90, 0, -0.02));
      }
    }
  }

  const model = tree.mesh();
  return { geometry: model.geometry, material: model.material, ornaments };
}
