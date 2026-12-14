import * as THREE from '../../../core/three.js';

export const tint = (hex, value = 1) => new THREE.Color(hex).multiplyScalar(value);

export function batch() {
  const positions = [], colors = [], uv = [];
  function triangle(a, b, c, base, second = base, third = base) {
    for (const point of [a, b, c]) {
      positions.push(...point);
      uv.push((point[0] + point[2] * .64) / 3.8, (point[1] - point[2] * .36) / 3.8);
    }
    for (const color of [base, second, third]) colors.push(color.r, color.g, color.b);
  }
  function quad(a, b, c, d, base, top = base) {
    triangle(a, b, c, base, base, top);
    triangle(a, c, d, base, top, top);
  }
  function mesh(map = null) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.computeVertexNormals();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, map, side: THREE.DoubleSide });
    const object = new THREE.Mesh(geometry, material);
    object.castShadow = object.receiveShadow = true;
    return object;
  }
  return { triangle, quad, mesh };
}

export function limestone(random, contrast = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#edece5';
  ctx.fillRect(0, 0, 512, 512);
  const paint = ['#798770', '#fff1c0', '#709490', '#ffffff', '#596858', '#c4cc6f'];
  for (let i = 0; i < 1600; i++) {
    const x = random() * 512, y = random() * 512;
    const r = (i < 300 ? 43 : 12) * random() + 1;
    ctx.fillStyle = paint[i % paint.length];
    ctx.globalAlpha = contrast * (.06 + random() * .23);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + r * .8, y - r);
    ctx.lineTo(x + r, y - r * .26);
    ctx.lineTo(x + r * .44, y + r * random());
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export function stoneDetails(stone, detail, random, palette) {
  // Each ashlar has clipped corners, a recessed joint and two hand-cut bevels.
  function block(points, depth, shade = 1) {
    const color = palette[Math.floor(random() * palette.length)];
    const center = [0, 1].map(k => points.reduce((v, p) => v + p[k], 0) / points.length);
    const outline = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      for (const offset of [-1, 1]) {
        const q = points[(i + offset + points.length) % points.length];
        const chip = .025 + random() * .065;
        outline.push(p.map((v, k) => v + (q[k] - v) * chip));
      }
    }
    const front = depth + random() * .045;
    function ring(z, inset) {
      return outline.map(([x, y]) => [
        x + (center[0] - x) * inset, y + (center[1] - y) * inset, z
      ]);
    }
    const face = ring(front, .105), rim = ring(front - .075, .012);
    const back = ring(-depth, .105), rear = ring(-depth + .075, .012);
    const mid = tint(color, shade);
    const edge = tint(color, shade * .83);
    for (let i = 0; i < outline.length; i++) {
      const j = (i + 1) % outline.length;
      const light = y => tint(color, shade * (.94 + (y - center[1]) * .09));
      stone.triangle([...center, front], face[i], face[j], mid, light(face[i][1]), light(face[j][1]));
      stone.quad(rim[i], rim[j], face[j], face[i], edge, mid);
      stone.quad(rear[i], rear[j], rim[j], rim[i], edge);
      stone.quad(back[i], back[j], rear[j], rear[i], edge);
      stone.triangle([...center, -depth], back[j], back[i], edge);
    }
  }
  function brick(left, right, bottom, top, depth, shade) {
    block([[left, bottom], [right, bottom], [right, top], [left, top]], depth, shade);
  }

  function rod(x, y, z, width, radius, color) {
    const point = (side, angle) => [x + side * width / 2, y + radius * Math.cos(angle), z + radius * Math.sin(angle)];
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, b = a + Math.PI / 4;
      detail.quad(point(-1, a), point(-1, b), point(1, b), point(1, a), tint(color));
      for (const s of [-1, 1]) {
        detail.triangle([x + s * width / 2, y, z], point(s, a), point(s, b), tint(color, .76));
      }
    }
  }

  // Fold each leaf around a raised midrib, with three pointed lobes.
  function leaf(x, y, z, size, angle, brightness) {
    const hue = [0x708e29, 0x9cae29, 0x51772c, 0xb5bd28][Math.floor(random() * 4)];
    const project = ([u, v, w]) => [
      x + size * (u * Math.cos(angle) - v * Math.sin(angle)),
      y + size * (u * Math.sin(angle) + v * Math.cos(angle)), z + w * size
    ];
    const shape = [[0,0,0],[-.32,.035,.05],[-.51,-.14,.11],[-.59,-.46,.13],[-.36,-.39,.17],[-.27,-.67,.19],
      [0,-.96,.28],[.27,-.67,.19],[.36,-.39,.17],[.59,-.46,.13],[.51,-.14,.11],[.32,.035,.05]].map(project);
    const mid = project([0,-.34,.235]);
    for (let i = 0; i < shape.length; i++) {
      const tone = brightness * (i < 6 ? 1.04 : .84);
      detail.triangle(mid, shape[i], shape[(i+1) % shape.length],
        tint(hue, tone), tint(hue, tone * .84), tint(hue, tone));
    }
  }

  function cluster(x, y, z, size, light) {
    for (let i = 0; i < 5; i++) {
      leaf(x + (random() - .5) * size, y + random() * size * .27,
        z + random() * .1, size * (.64 + random() * .54), (i-2) * .67, light);
    }
  }

  return { block, brick, rod, leaf, cluster };
}
