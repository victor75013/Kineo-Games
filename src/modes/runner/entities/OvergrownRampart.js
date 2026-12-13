import { batch, limestone, stoneDetails, tint } from './ArchGeometry.js';
import { addSnowLayer, addSnowPatch } from './ScenerySnow.js';

// 01-rempart-envahi: share the two static batches between the preview and track.
const models = new Map();
const shoulder = 2.85;
const crown = 7.04;
function build(half) {
  let seed = 173;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const stone = batch(), detail = batch();
  const outer = half + .94;
  const inner = half - .12;
  const palette = [0x89968a, 0x929785, 0x859281, 0x819082, 0x9b9e8d];

  const { block, brick, rod, leaf, cluster } = stoneDetails(stone, detail, random, palette);

  // Wedge joints radiate from a common spring line. The recessed spandrels
  // follow the outer curve and support the level, ivy-covered parapet.
  const count = 13;
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI / count, b = (i + 1) * Math.PI / count;
    const arc = (t, r, h) => [r * Math.cos(t), shoulder + h * Math.sin(t)];
    const l = arc(b, outer, 4.12), r = arc(a, outer, 4.12);
    block([arc(a, inner, 3.08), r, l, arc(b, inner, 3.08)], i === 6 ? 1.12 : 1, 1.13);
    const rows = Math.max(1, Math.round((crown - (l[1] + r[1]) / 2) / .86));
    const at = (p, t) => [p[0], p[1] - .12 + (crown - p[1] + .12) * t];
    for (let n = 0; n < rows; n++) {
      block([at(l, n / rows), at(r, n / rows), at(r, (n + 1) / rows), at(l, (n + 1) / rows)], .77, .77);
    }
  }

  function banner(x) {
    rod(x, 6, 1.26, 1.98, .097, 0x9d5733);
    for (const side of [-1, 1]) {
      rod(x + side * .91, 6, 1.26, .23, .171, 0xc07b42);
      rod(x + side * .445, 6, 1.26, .21, .134, 0xcb4926);
      const strap = x + side * .445;
      detail.quad([strap-.1,5.74,1.35], [strap+.1,5.74,1.35],
        [strap+.1,6,1.39], [strap-.1,6,1.39], tint(0xb63821));
    }
    // A continuous folded swallowtail, lit from burnt red to vermilion.
    const tip = [x, 4.22, 1.44];
    const fold = [x, 5.34, 1.36];
    for (const side of [-1, 1]) {
      const top = [x + side * .56, 5.83, 1.36];
      const bottom = [x + side * .6, 3.69, 1.47];
      const edge = [x + side * .49, 4.02, 1.38];
      detail.triangle(top, [x, 5.74, 1.29], fold, tint(0xb93320), tint(0x80261e), tint(0xa32a20));
      detail.triangle(top, fold, tip, tint(0xb7321d), tint(0xbb3924), tint(0xf95120));
      detail.triangle(top, tip, edge, tint(0x92221c), tint(0xec481d), tint(0xe63c18));
      detail.triangle(tip, edge, bottom, tint(0xff631e));
      detail.triangle(top, edge, bottom, tint(0xcb3825), tint(0xff5221), tint(0xff7c29));
    }
  }

  function vine(x, y, z, length, side) {
    const steps = Math.ceil(length / .31);
    let last = [x, y, z];
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const next = [x + side * (.14 * Math.sin(i * .83) + .36 * Math.sin(t * Math.PI)),
        y - length * t, z + .12 * t];
      const edge = p => [p[0] + .035, p[1], p[2]];
      detail.quad(last, edge(last), edge(next), next, tint(0x65622c));
      leaf(...next, .28 + random() * .3, (i % 2 ? 1 : -1) * (.44 + random() * .55), 1.12);
      if (i % 3 === 0) leaf(...next, .32, -.1, 1.35);
      last = next;
    }
  }

  for (const side of [-1, 1]) {
    const x = outer + 1.19;
    const course = (from, to, bottom, top, depth, shade = 1) => {
      const a = side * from, b = side * to;
      brick(Math.min(a,b), Math.max(a,b), bottom, top, depth, shade);
    };
    course(inner - .12, outer, -.16, 1.25, 1.16);
    course(inner, outer, 1.25, 2.04, 1);
    course(inner, outer, 2.04, shoulder, 1);
    // Stagger the joints between courses and step out at the footing and cap.
    const rows = [
      [-.16,1.52,1.68,1.29,.43], [1.52,2.93,1.51,1.17,.66],
      [2.93,4.04,1.34,1.03,.39], [4.04,5.21,1.29,1.01,.57],
      [5.21,6.27,1.27,1.04,.42], [6.27,7.06,1.47,1.23,.56],
      [7.06,8.04,1.22,1.02,.5]
    ];
    for (const [bottom, top, width, depth, split] of rows) {
      const from = Math.max(outer - .035, x - width);
      const to = x + width;
      const seam = from + (to - from) * split;
      course(from, seam, bottom, top, depth, .94);
      course(seam, to, bottom, top, depth);
    }
    banner(side * x);
    cluster(side * (x + .43), 8.04, 1.04, .46, 1.22);
    cluster(side * (x + 1.04), 7.07, 1.21, .29, 1.25);
    cluster(side * (x + 1.19), 2.97, 1.22, .39, 1.06);
    cluster(side * (x + .58), 1.57, 1.32, .33, .91);
    vine(side * (outer - .08), crown, 1.3, side > 0 ? 6.31 : 1.87, side);
    vine(side * (outer - .64), 7.1, 1, side > 0 ? 2.1 : 1.26, side);
    for (let i = 0; i < 15; i++) {
      const px = side * (inner + .25 + random() * 3.73);
      const height = .16 + random() * .43;
      leaf(px, -.045, 1.49 + random() * .43, height, Math.PI + random() * 2 - 1, .95);
    }
  }
  for (let i = 0; i < 39; i++) {
    const x = (2 * i / 38 - 1) * outer;
    const size = .19 + Math.abs(x) * .064 + random() * .22;
    const z = Math.abs(x) < 1.9 ? .84 : 1.01;
    cluster(x, crown + random() * .1, z, size, .82);
    cluster(x, crown + .14 + random() * .13, z + .1, size * .83, 1.34);
  }
  return [stone.mesh(limestone(random)), detail.mesh()];
}

export function addOvergrownRampart(group, half) {
  if (!models.has(half)) models.set(half, build(half));
  for (const model of models.get(half)) group.add(model.clone());
  const snow = addSnowLayer(group);
  for (const side of [-1, 1]) {
    addSnowPatch(snow, side * (half + 2.13), 8.1, 0, 1.45, .16, 1.24);
    addSnowPatch(snow, side * (half + 2.74), 1.55, 1.23, .95, .09, .27);
    addSnowPatch(snow, side * (half + 2.58), 2.95, 1.08, .83, .09, .28);
  }
  for (let i = -4; i <= 4; i++) addSnowPatch(snow, i * (half + .35) / 4, 7.17, 0, 1, .22, 1.18);
}
