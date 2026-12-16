import * as THREE from '../../../core/three.js';
import { RUNNER_CHARACTERS } from '../../runner/theme/wardrobe.js';
import { createHead } from './ExerciseHead.js';

let studio;
let unavailable = false;

const linear = hex => new THREE.Color(hex).convertSRGBToLinear();

// Outfit and hair details for each character, read from the character art.
const looks = [
  { top: 'tank', hair: 'puff', female: true, hairTie: 0x2f8784, torsoStripe: 0xe7eee9, legStripe: 0xe7eee9, legAccent: 0xc98a5a,
    shoe: 0x2f8784, lace: 0xe9efec, sock: null, wristband: 0x2a3036 },
  { top: 'hoodie', hair: 'ponytail', female: true, torsoStripe: 0xdfe2df, legStripe: 0xd7d0c2,
    shoe: 0x8a9096, lace: 0xd4d7da, sock: 0x2b2d31 },
  { top: 'tee', hair: 'shortCurls', legStripe: 0xc98a52,
    shoe: 0x8a8682, lace: 0xd98a3a, sock: 0x2e2f34 },
  { top: 'tee', hair: 'curls', beard: true, torsoStripe: 0xc5d48a, legStripe: 0xc5d48a,
    shoe: 0x7b8f58, lace: 0xd9dfc0, sock: 0x2e2f34, wristband: 0x23272b }
];

function random(seed) {
  return () => ((seed = seed * 16807 % 2147483647) - 1) / 2147483646;
}

function roundedBox(width, height, depth, radius, segments = 6) {
  const geometry = new THREE.BoxGeometry(width, height, depth, segments, segments, segments);
  const position = geometry.attributes.position;
  const inner = [width / 2 - radius, height / 2 - radius, depth / 2 - radius];
  const point = new THREE.Vector3();
  const core = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    core.set(
      THREE.MathUtils.clamp(point.x, -inner[0], inner[0]),
      THREE.MathUtils.clamp(point.y, -inner[1], inner[1]),
      THREE.MathUtils.clamp(point.z, -inner[2], inner[2])
    );
    point.sub(core);
    if (point.lengthSq() > 0) point.setLength(radius);
    point.add(core);
    position.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function canvasTexture(width, height, paint, repeat = [1, 1]) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeat);
  texture.encoding = THREE.sRGBEncoding;
  texture.anisotropy = 4;
  return texture;
}

function woodTexture() {
  const next = random(11);
  return canvasTexture(256, 256, (context, width, height) => {
    context.fillStyle = '#8d6847';
    context.fillRect(0, 0, width, height);
    for (let i = 0; i < 90; i++) {
      const dark = next() < .6;
      context.strokeStyle = dark ? `rgba(58,36,20,${.1 + next() * .2})` : `rgba(220,180,130,${.06 + next() * .1})`;
      context.lineWidth = .6 + next() * 1.8;
      context.beginPath();
      const y = next() * height;
      const wave = 2 + next() * 4;
      for (let x = 0; x <= width; x += 8) {
        const offset = y + Math.sin(x / (30 + wave * 9) + wave) * wave;
        if (x === 0) context.moveTo(x, offset);
        else context.lineTo(x, offset);
      }
      context.stroke();
    }
  });
}

function matTexture() {
  return canvasTexture(256, 64, (context, width, height) => {
    context.fillStyle = '#3f5c61';
    context.fillRect(0, 0, width, height);
    for (let y = 0; y < height; y += 4) {
      context.fillStyle = 'rgba(15,30,34,.28)';
      context.fillRect(0, y, width, 1.2);
      context.fillStyle = 'rgba(160,200,205,.07)';
      context.fillRect(0, y + 1.2, width, .8);
    }
  }, [4, 1]);
}

function createStudio() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-76, 76, 60, -60, 1, 900);

  // The light rig turns with the camera so every view keeps the same modelling.
  const rig = new THREE.Group();
  rig.position.x = 76;
  scene.add(rig);
  rig.add(new THREE.HemisphereLight(0xe4ecf7, 0x4b3f36, .72));
  const key = new THREE.DirectionalLight(0xfff0de, 1.05);
  key.position.set(-60, 60, 150);
  key.target.position.set(0, -85, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -110, right: 110, top: 90, bottom: -90, near: 1, far: 600 });
  key.shadow.bias = -.0006;
  key.shadow.radius = 4;
  const rim = new THREE.DirectionalLight(0xffc387, .8);
  rim.position.set(130, 40, -120);
  rim.target.position.set(0, -85, 0);
  const fill = new THREE.DirectionalLight(0x9fb8da, .28);
  fill.position.set(90, -40, 160);
  fill.target.position.set(0, -85, 0);
  rig.add(key, key.target, rim, rim.target, fill, fill.target);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 320), new THREE.ShadowMaterial({ opacity: .3 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(76, -113, 0);
  ground.receiveShadow = true;
  scene.add(ground);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), contactMaterial());
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  const props = {};
  for (const kind of ['mat', 'step', 'chair', 'band', 'weight']) {
    const group = new THREE.Group();
    scene.add(group);
    props[kind] = group;
  }
  const surface = (color, roughness = .8, extra = {}) =>
    new THREE.MeshStandardMaterial({ color: linear(color), roughness, ...extra });
  const add = (kind, geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    props[kind].add(mesh);
    return mesh;
  };

  add('mat', roundedBox(124, 1.5, 34, .7, 4), new THREE.MeshStandardMaterial({ map: matTexture(), roughness: .9 }),
    76, -112.25, 0);

  // Aerobic step: grey body and a ribbed rubber top.
  add('step', roundedBox(40, 23.4, 28, 2.2), surface(0x434b52, .55), 107.5, -100.6, 0);
  add('step', roundedBox(37.5, 1.1, 25.5, .5, 3), surface(0x23282d, .95), 107.5, -88.4, 0);
  for (const x of [93, 122]) add('step', roundedBox(5, 1.2, 29, .5, 3), surface(0x2c3237, .7), x, -106, 0);

  // Wooden physiotherapy chair.
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: .55 });
  add('chair', roundedBox(32, 3, 24, 1.2), wood, 61, -77, 0);
  add('chair', roundedBox(3, 13, 24, 1.2), wood, 47.5, -51, 0);
  for (const z of [-10.5, 10.5]) {
    add('chair', new THREE.CylinderGeometry(1.1, 1.3, 36, 12), wood, 47.5, -60.5, z);
  }
  for (const x of [49, 73]) for (const z of [-9.5, 9.5]) {
    add('chair', new THREE.CylinderGeometry(1.15, 1.55, 34.5, 12), wood, x, -95.7, z);
  }
  add('chair', new THREE.CylinderGeometry(.7, .7, 19, 8), wood, 61, -100, 9.5).rotation.z = Math.PI / 2;
  add('chair', new THREE.CylinderGeometry(.7, .7, 19, 8), wood, 61, -100, -9.5).rotation.z = Math.PI / 2;

  // Wall anchor for the elastic band.
  add('band', roundedBox(5, 7, 6, 1.2, 3), surface(0x30363c, .6), 15, -109.5, 4.6);

  return { renderer, scene, camera, rig, shadow, ground, props, avatars: [], visible: null, size: '' };
}

function contactMaterial() {
  const size = 32;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const radius = Math.hypot((x + .5) * 2 / size - 1, (y + .5) * 2 / size - 1);
      pixels[(y * size + x) * 4 + 3] = 110 * Math.max(0, 1 - radius * radius) ** 2;
    }
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}

function shape(profile, segments = 32, rows = 0) {
  const points = profile.map(([radius, along]) => new THREE.Vector2(radius, along));
  if (rows) {
    // Extra rows keep vertex-coloured trims sharp.
    const dense = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const steps = Math.max(1, Math.round((points[i].y - points[i - 1].y) * rows));
      for (let k = 1; k <= steps; k++) dense.push(points[i - 1].clone().lerp(points[i], k / steps));
    }
    return new THREE.LatheGeometry(dense, segments);
  }
  return new THREE.LatheGeometry(points, segments);
}

const torsoProfile = [[0, 0], [.74, 0], [.86, .1], [.82, .26], [.79, .44], [.9, .65], [1, .82], [.91, .92], [.52, 1], [0, 1]];
const femaleTorsoProfile = [[0, 0], [.78, 0], [.88, .1], [.8, .26], [.74, .42], [.86, .62], [.96, .8], [.88, .92], [.5, 1], [0, 1]];
const upperLimb = shape([[0, 0], [.63, 0], [.77, .14], [1, .63], [.85, .91], [0, 1]], 24);
const oval = new THREE.SphereGeometry(1, 32, 20);
const smallOval = new THREE.SphereGeometry(1, 16, 10);
const block = new THREE.BoxGeometry(1, 1, 1);
const tube = new THREE.CylinderGeometry(1, 1, 1, 16).translate(0, .5, 0);
const up = new THREE.Vector3(0, 1, 0);
// Paired rings at the sleeve, shorts and sock hems keep the fabric edges crisp.
const stations = [0, .04, .08, .125, .18, .24, .3, .33, .335, .375, .43, .5, .53, .56, .565, .625, .69, .75,
  .81, .875, .925, .93, .965, 1];
const sides = 28;
const pressure = linear(0xff8a3d);
const thighProfile = [3.6, 4.7, 4.4, 3.85, 3.05, 3.5, 3.15, 2.26, 1.72];
const armProfile = [2.65, 3.2, 2.98, 2.55, 2.28, 2.5, 2.22, 1.83, 1.52];
const wristProfile = [2.75, 3.25, 3.08, 2.72, 2.45, 2.5, 2.25, 1.95, 1.75];
const builds = [
  { width: .96, depth: .89, leg: 1.01, arm: .92, head: 1.01 },
  { width: .91, depth: .85, leg: .89, arm: .86, head: .97 },
  { width: 1.06, depth: 1, leg: .96, arm: 1.03, head: 1 },
  { width: 1.15, depth: 1.06, leg: 1.04, arm: 1.12, head: 1.04 }
];

function skinMesh(parent) {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .72, side: THREE.DoubleSide
  }));
  const count = stations.length * sides;
  for (const name of ['position', 'color']) {
    mesh.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  }
  const indices = [];
  for (let ring = 0; ring < stations.length - 1; ring++) {
    for (let side = 0; side < sides; side++) {
      const a = ring * sides + side;
      const b = ring * sides + (side + 1) % sides;
      indices.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  mesh.geometry.setIndex(indices);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Angle 0 faces the back of the limb, π the front and π/2 the side nearest the camera.
function angularGap(a, b) {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function bend(mesh, [a, b, c], depths, widths, scale, paint) {
  const { fabric, skin, hem, sock, stripes = [], outward, effort = 0, focus = 0 } = paint;
  const pos = mesh.geometry.attributes.position;
  const colors = mesh.geometry.attributes.color;
  const color = new THREE.Color();
  for (const [i, t] of stations.entries()) {
    const [start, end] = t <= .5 ? [a, b] : [b, c];
    const local = t <= .5 ? t * 2 : (t - .5) * 2;
    const tangent = [end[0] - start[0], end[1] - start[1]];
    if (t === .5) {
      const upperLength = Math.hypot(...tangent) || 1;
      const lower = [c[0] - b[0], c[1] - b[1]];
      const lowerLength = Math.hypot(...lower) || 1;
      tangent[0] = tangent[0] / upperLength + lower[0] / lowerLength;
      tangent[1] = tangent[1] / upperLength + lower[1] / lowerLength;
    }
    const length = Math.hypot(...tangent) || 1;
    const x = start[0] + (end[0] - start[0]) * local;
    const y = start[1] + (end[1] - start[1]) * local;
    const depth = THREE.MathUtils.lerp(depths[t <= .5 ? 0 : 1], depths[t <= .5 ? 1 : 2], local);
    const slot = t * (widths.length - 1);
    const lower = Math.min(Math.floor(slot), widths.length - 2);
    const radius = scale * THREE.MathUtils.lerp(widths[lower], widths[lower + 1], slot - lower);
    const covered = t <= hem;
    for (let j = 0; j < sides; j++) {
      const theta = j * Math.PI * 2 / sides;
      const normal = Math.cos(theta);
      const n = normal * radius / length;
      const index = i * sides + j;
      pos.setXYZ(index, x - tangent[1] * n, -(y + tangent[0] * n), depth + Math.sin(theta) * radius * .83);
      if (covered) {
        color.copy(fabric);
        // Sports trims spiral around the outside of the limb, like on the character art.
        const sideTheta = outward > 0 ? theta : Math.PI * 2 - theta;
        for (const stripe of stripes) {
          if (t < stripe.from || t > stripe.to) continue;
          const center = stripe.angle + (t - stripe.from) * stripe.twist;
          if (angularGap(sideTheta, center) < stripe.width) color.copy(stripe.color);
        }
      } else if (sock && t >= sock.from) {
        color.copy(sock.color);
      } else {
        color.copy(skin);
      }
      const emphasis = Math.max(0, Math.sin(Math.PI * t * 2)) * Math.max(0, normal * focus);
      color.lerp(pressure, effort * emphasis * .8);
      colors.setXYZ(index, color.r, color.g, color.b);
    }
  }
  pos.needsUpdate = colors.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}
const vector = new THREE.Vector3();

function shoeShape(sole) {
  const geometry = oval.clone();
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const height = sole ? Math.max(-.38, y * .48) : Math.max(-.48, y * (1 - x * .36));
    position.setXYZ(i, x, height, z * (.93 + x * .15));
  }
  geometry.computeVertexNormals();
  return geometry;
}

const upperShoe = shoeShape(false);
const outsole = shoeShape(true);

function torsoGeometry(look, shirt, skin) {
  const geometry = shape(look.female ? femaleTorsoProfile : torsoProfile, 64, 60);
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const stripe = look.torsoStripe === undefined ? null : linear(look.torsoStripe);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = Math.abs(position.getZ(i));
    color.copy(shirt);
    if (stripe && z > .3) {
      const bands = look.top === 'hoodie' ? [[.3, .62], [.6, .42]] : [[.42, .5]];
      if (bands.some(([start, slope]) => Math.abs(y - (start + slope * x)) < .04)) color.copy(stripe);
    }
    // Tank tops leave the shoulders bare.
    if (look.top === 'tank' && y > .78 && z > .5) color.copy(skin);
    colors.set([color.r, color.g, color.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function createAvatar(index) {
  const preset = RUNNER_CHARACTERS[index];
  const look = looks[index] ?? looks[2];
  const build = builds[index] ?? builds[2];
  const root = new THREE.Group();
  const material = (hex, roughness = .86) => new THREE.MeshStandardMaterial({ color: linear(hex), roughness });
  const skin = material(preset.skin ?? 0xe5aa75, .62);
  const shirt = material(preset.shirt, .9);
  const collarColor = shirt.clone();
  collarColor.color.multiplyScalar(.62);
  const pants = material(preset.pants, .9);
  const hair = material(preset.hair, .78);
  const hairLight = hair.clone();
  hairLight.color.lerp(linear(0xa77a5c), .18);
  const hairDark = hair.clone();
  hairDark.color.multiplyScalar(.72);
  const shoe = material(look.shoe, .7);
  const lace = material(look.lace, .8);
  const sole = material(0xe9e6de, .8);
  const torsoMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 });
  const torsoShape = torsoGeometry(look, shirt.color, skin.color);
  const support = material(0x2d3237, .45);
  const elastic = material(0x4f9a6b, .55);
  const sleeve = look.top === 'tank' ? skin : shirt;

  function part(geometry, surface, parent = root) {
    const mesh = new THREE.Mesh(geometry, surface);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function detail(parent, surface, x, y, z, width, height, depth, geometry = oval) {
    const mesh = part(geometry, surface, parent);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    return mesh;
  }

  const hips = part(oval, pants);
  const torso = part(torsoShape, torsoMaterial);
  const collar = part(oval, collarColor);
  const waist = part(oval, collarColor);
  const neck = part(upperLimb, skin);
  const hood = look.top === 'hoodie' ? part(oval, shirt) : null;
  const head = createHead({ look, skin, hair, hairLight, hairDark, accent: look.hairTie === undefined ? null : material(look.hairTie, .6) });
  root.add(head);

  const limbs = [-1, 1].map(side => {
    const hand = new THREE.Group();
    root.add(hand);
    detail(hand, skin, 0, -1.12, 0, 1.49, 2.07, 1.1);
    detail(hand, skin, .98, -.91, side * .47, .57, 1.04, .53);
    detail(hand, skin, -.25, -2.35, 0, 1.25, .9, 1.02, smallOval);
    if (look.wristband !== undefined) detail(hand, material(look.wristband, .7), 0, .25, 0, 1.75, .75, 1.35);
    else if (look.top === 'hoodie') detail(hand, collarColor, 0, .45, 0, 1.85, .9, 1.45);
    const foot = new THREE.Group();
    root.add(foot);
    detail(foot, shoe, 0, 0, 0, 5.2, 2.42, 2.63, upperShoe);
    detail(foot, sole, .08, -1.29, 0, 5.22, 1.36, 2.69, outsole);
    detail(foot, shoe, -1.6, .9, 0, 1.9, 1.5, 2.2, smallOval);
    for (const x of [.5, 1.3, 2.1]) {
      detail(foot, lace, x, 1.86 - x * .21, 0, .24, .18, 1.2, smallOval);
    }
    return { leg: skinMesh(root), arm: skinMesh(root), shoulder: part(oval, sleeve), hand, foot };
  });
  const weights = [0, 1].map(() => {
    const dumbbell = new THREE.Group();
    detail(dumbbell, material(0x9aa0a4, .3), 0, 0, 0, .55, .55, 7, new THREE.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2));
    for (const z of [-3.4, 3.4]) {
      detail(dumbbell, support, 0, 0, z, 2.6, 2.6, 1.6, new THREE.CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2));
    }
    root.add(dumbbell);
    return dumbbell;
  });
  const band = part(tube, elastic);
  return { root, hips, torso, collar, waist, neck, hood, head, limbs, pants, shirt, skin, preset, look, build, weights, band };
}

function segment(mesh, origin, end, depth, radius, thickness = radius) {
  vector.set(end[0] - origin[0], origin[1] - end[1], 0);
  const length = Math.max(.01, vector.length());
  mesh.position.set(origin[0], -origin[1], depth);
  mesh.quaternion.setFromUnitVectors(up, vector.divideScalar(length));
  mesh.scale.set(radius, length, thickness);
}

function place(mesh, point, z, xScale, yScale, zScale) {
  mesh.position.set(point[0], -point[1], z);
  mesh.scale.set(xScale, yScale, zScale);
}

function legStripes(look, shorts) {
  if (look.legStripe === undefined) return [];
  const color = linear(look.legStripe);
  if (!shorts) {
    // Leggings: a long light spiral and a warm accent towards the knee.
    return [
      { color, from: .04, to: .9, angle: 2.3, twist: -2.1, width: .2 },
      { color: linear(look.legAccent ?? look.legStripe), from: .32, to: .6, angle: 2.9, twist: -1.2, width: .24 }
    ];
  }
  return [{ color, from: .03, to: .33, angle: 2.4, twist: -2.6, width: .3 }];
}

function poseAvatar(model, { joints, farLeg, weight, footLift, bilateral, effort = 0, focus, prop }) {
  const [head, shoulder, hip, knee, ankle, elbow, hand] = joints;
  const headCenter = [head[0], head[1] + 6];
  const { hips, torso, neck, limbs, build, look, preset } = model;
  const tilt = Math.atan2(hip[0] - shoulder[0], hip[1] - shoulder[1]);
  const chestTop = [shoulder[0] - Math.sin(tilt) * 1.4, shoulder[1] - Math.cos(tilt) * 1.4];
  place(hips, hip, 0, 6.3 * build.depth, 4.7, 6.6 * build.width);
  segment(torso, hip, chestTop, 0, 6.75 * build.depth, 7.75 * build.width);
  segment(neck, shoulder, [headCenter[0] - 1, headCenter[1]], 0, 3.05 * build.depth, 3.2 * build.width);
  place(model.collar, chestTop, 0, 3.6 * build.depth, .86, 3.6 * build.width);
  place(model.waist, [hip[0], hip[1] - .8], 0, 5.2 * build.depth, 1.2, 6.25 * build.width);
  model.collar.rotation.z = model.waist.rotation.z = tilt;
  if (model.hood) {
    // The hood rests between the shoulder blades, behind the neck.
    const back = [Math.cos(tilt), -Math.sin(tilt)];
    place(model.hood, [chestTop[0] - back[0] * 3.6, chestTop[1] - back[1] * 3.6 - 1], 0,
      2.6 * build.depth, 3.3, 4.6 * build.width);
    model.hood.rotation.z = tilt;
  }
  model.head.position.set(headCenter[0], -headCenter[1], 0);
  model.head.rotation.z = tilt;
  model.head.scale.setScalar(build.head);

  const stripes = legStripes(look, preset.shorts);
  const sock = look.sock === null ? null : { color: linear(look.sock), from: .93 };
  limbs.forEach((limb, index) => {
    const near = index === 1;
    const side = near ? 1 : -1;
    const z = side * 4.8 * build.width;
    const [legKnee, legAnkle] = near ? [knee, ankle] : farLeg;
    const shoulderPoint = [shoulder[0], shoulder[1] + 1.4];
    const armElbow = near ? elbow : [elbow[0] - 2, elbow[1] - 1];
    const armHand = near ? hand : [hand[0] - 3, hand[1] - 1.5];
    const shoulderDepth = side * 7 * build.width;
    const elbowDepth = side * 8.25 * build.width;
    const reaching = Math.min(1, Math.abs(armHand[0] - shoulderPoint[0]) / 30);
    const handDepth = side * (8.35 - reaching * 3.5) * build.width;
    const ankleDepth = z + side * .65;
    const legEffort = near || bilateral ? effort : 0;
    const workingSide = focus === 'quads' ? -1 : 1;
    bend(limb.leg, [hip, legKnee, legAnkle], [z * .85, z, ankleDepth], thighProfile, build.leg, {
      fabric: model.pants.color, skin: model.skin.color, hem: preset.shorts ? .332 : .965,
      sock, stripes, outward: side, effort: legEffort, focus: workingSide
    });
    place(limb.shoulder, shoulderPoint, shoulderDepth,
      3.3 * build.arm, 3.5 * build.arm, 2.95 * build.arm);
    const sleeveHem = look.top === 'tank' ? -1 : preset.longSleeves ? .965 : .332;
    bend(limb.arm, [shoulderPoint, armElbow, armHand], [shoulderDepth, elbowDepth, handDepth],
      preset.longSleeves ? wristProfile : armProfile, build.arm, {
        fabric: model.shirt.color, skin: model.skin.color, hem: sleeveHem, outward: side,
        stripes: look.top === 'hoodie'
          ? [{ color: linear(look.torsoStripe), from: .05, to: .45, angle: 2.2, twist: -1.5, width: .22 }]
          : []
      });
    limb.hand.position.set(armHand[0], -armHand[1], handDepth);
    limb.hand.rotation.z = Math.atan2(armHand[0] - armElbow[0], armHand[1] - armElbow[1]);
    const lift = near ? footLift : 0;
    const heel = [legAnkle[0] + 2.9, legAnkle[1] + 1.8 - lift * 2.4];
    limb.foot.position.set(heel[0], -heel[1], ankleDepth);
    limb.foot.rotation.z = lift * .9;
    limb.foot.rotation.y = -side * .09;
    const dumbbell = model.weights[index];
    dumbbell.visible = Boolean(weight);
    if (weight) dumbbell.position.set(armHand[0], -armHand[1] - 2.2, handDepth);
  });
  model.band.visible = prop === 'band';
  if (model.band.visible) segment(model.band, [16, 109], ankle, 4.6, .9);
}

// layer 'full' draws everything, 'props' the set without the body (a painted
// figure goes on top) and 'front' only what sits in front of that figure.
export function drawExerciseModel(context, pose, avatar, top, height, view, resolution = 3, layer = 'full') {
  if (unavailable) return false;
  try {
    studio ??= createStudio();
    renderModel(context, pose, avatar, top, height, view, resolution, layer);
    return true;
  } catch (error) {
    unavailable = true;
    console.warn('Le rendu 3D des exercices est indisponible.', error);
    return false;
  }
}

const elevation = .1;

function renderModel(context, pose, avatar, top, height, view, resolution, layer) {
  const { renderer, scene, camera, rig, shadow, ground, props, avatars } = studio;
  if (!avatars[avatar]) {
    avatars[avatar] = createAvatar(avatar);
    scene.add(avatars[avatar].root);
  }
  const model = avatars[avatar];
  if (studio.visible) studio.visible.root.visible = false;
  model.root.visible = true;
  studio.visible = model;
  for (const child of model.root.children) child.visible = true;
  poseAvatar(model, pose);
  props.mat.visible = pose.training || pose.prop === 'mat' || pose.prop === 'band';
  props.step.visible = pose.prop === 'step';
  props.chair.visible = pose.prop === 'chair';
  props.band.visible = pose.prop === 'band';
  if (layer !== 'full') {
    const kept = layer === 'props' ? [model.band] : [model.weights[1]];
    for (const child of model.root.children) child.visible = kept.includes(child) && child.visible;
    if (layer === 'front') for (const group of Object.values(props)) group.visible = false;
  }
  ground.visible = shadow.visible = layer !== 'front';
  const floorPose = pose.prop === 'mat' || pose.prop === 'band';
  const [hipX] = pose.joints[2];
  const [ankleX] = pose.joints[4];
  // Lying bodies rest on the mat; standing feet press it a little lower.
  const matTop = floorPose ? (layer === 'full' ? -108.3 : -110.9) : -110.6;
  props.mat.position.y = matTop + 111.5;
  const floorY = props.mat.visible ? matTop + .05 : -112.9;
  ground.position.y = props.mat.visible ? matTop : -113;
  shadow.position.set(floorPose ? hipX : (ankleX + pose.farLeg[1][0]) / 2 + 2, floorY, 0);
  shadow.scale.set(floorPose ? 56 : 17, floorPose ? 13 : 14, 1);
  const size = `${resolution}:${height}`;
  if (studio.size !== size) {
    renderer.setSize(152 * resolution, height * resolution, false);
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    studio.size = size;
  }
  const turn = view === 'front' ? Math.PI / 2 : view === 'back' ? -Math.PI / 2 : 0;
  rig.rotation.y = turn;
  const centerY = -(top + height / 2);
  const distance = 350;
  camera.position.set(
    76 + Math.sin(turn) * Math.cos(elevation) * distance,
    centerY + Math.sin(elevation) * distance,
    Math.cos(turn) * Math.cos(elevation) * distance
  );
  camera.lookAt(76, centerY, 0);
  if (layer === 'props') {
    // The furniture gets the same dark contour as the illustrated coach, so
    // both look drawn in one style. It only changes with the set, not with the
    // movement, so it is computed once per exercise.
    const key = `${size}|${view}|${top}|${pose.prop}|${props.mat.visible}|${matTop}`;
    if (studio.outlineKey !== key) {
      ground.visible = shadow.visible = false;
      renderer.render(scene, camera);
      studio.outline = outlineOf(renderer.domElement, resolution * .5, studio.outline);
      studio.outlineKey = key;
      ground.visible = shadow.visible = true;
    }
  }
  renderer.render(scene, camera);
  if (layer === 'props') {
    context.save();
    context.globalAlpha = .62;
    context.drawImage(studio.outline, 0, top, 152, height);
    context.restore();
  }
  context.drawImage(renderer.domElement, 0, top, 152, height);
}

// Dark silhouette of a render, grown by `radius` pixels on every side.
function outlineOf(source, radius, reuse) {
  const { width, height } = source;
  const tint = document.createElement('canvas');
  tint.width = width;
  tint.height = height;
  const t = tint.getContext('2d');
  t.drawImage(source, 0, 0);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = 'rgb(44, 26, 20)';
  t.fillRect(0, 0, width, height);
  const out = reuse ?? document.createElement('canvas');
  out.width = width;
  out.height = height;
  const o = out.getContext('2d');
  o.clearRect(0, 0, width, height);
  for (let k = 0; k < 12; k++) {
    const angle = k * Math.PI / 6;
    o.drawImage(tint, Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  return out;
}
