import * as THREE from '../../../core/three.js';
import { facets } from './SceneryGeometry.js';
import { BEACH_PORTAL_SECTION, beachZone } from '../logic/BeachZones.js';
import { beachHarbor, beachHouses } from './BeachLandmarks.js';

const box = new THREE.BoxGeometry();
const head = new THREE.IcosahedronGeometry(0.5, 1);
const pole = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
const trunk = new THREE.CylinderGeometry(0.43, 0.56, 1, 9);
const dune = new THREE.IcosahedronGeometry(0.5, 1);
const wood = [0xbb8758, 0xcc9969, 0xaf794f, 0xd5a576, 0xc28b5e];
const fabric = [0xef6553, 0x37aeb3, 0xf2bc4c, 0x507bac];
const skin = [0xad683e, 0xde9d66, 0x85543a, 0xefb98d];
const beachLayout = [
  'volleyball', 'loungers', 'ice cream', 'barbecue', 'surf', 'dunes', 'loungers',
  'surf', 'picnic', 'volleyball', 'picnic', 'lifeguard', 'dunes', 'surf'
];
const painted = new THREE.MeshLambertMaterial({ vertexColors: true });

function palmLeaf() {
  const positions = [];
  function triangle(a, b, c) {
    positions.push(...a, ...b, ...c, ...c, ...b, ...a);
  }
  const spine = t => [0, Math.sin(Math.PI * t) * 0.28 - 0.54 * t ** 3, t];
  for (let i = 0; i < 13; i++) {
    const t = i / 13;
    const a = spine(t);
    const b = spine((i + 1) / 13);
    const mid = spine((i + 0.48) / 13);
    for (const side of [-1, 1]) {
      const spread = 0.24 * Math.sin(Math.PI * (0.12 + t * 0.88)) ** 0.75;
      const tip = [side * spread, mid[1] - spread * 0.43, mid[2] + spread * 0.66];
      const root = [side * 0.016, mid[1] - 0.025, mid[2]];
      triangle(a, root, b);
      triangle(a, tip, root);
      triangle(root, tip, [0, b[1], mid[2] + 0.015]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const frond = palmLeaf();

const dunePatches = [
  { x: -9.3, z: -2.35, width: 3.9, depth: 2.45, height: .37, skew: .47 },
  { x: -7.35, z: 1.36, width: 2.6, depth: 2.65, height: .25, skew: -.32 },
  { x: -11.8, z: .7, width: 4.2, depth: 3.65, height: .37, skew: -.41 }
];
const sandLevel = -.355;

function duneSurface(x, z, length) {
  let rise = 0;
  for (const patch of dunePatches) {
    const along = z - patch.z;
    const cross = x - patch.x + along * patch.skew;
    const distance = (cross / patch.width) ** 2 + (along / patch.depth) ** 2;
    rise += patch.height * Math.max(0, 1 - distance) ** 2;
  }
  const seam = 1 - THREE.MathUtils.smoothstep(Math.abs(z), length / 2 - .85, length / 2);
  return sandLevel + rise * seam;
}

function sculptDuneGround(length) {
  const geometry = new THREE.PlaneGeometry(51, length, 144, 40);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(-12.5, 0, 0);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    positions.setY(i, duneSurface(positions.getX(i), positions.getZ(i), length));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function duneBlade() {
  const vertices = [];
  function triangle(a, b, c) {
    vertices.push(...a, ...b, ...c, ...c, ...b, ...a);
  }
  const edge = (t, side) => [
    side * (1 - t) ** .68 * .5,
    t - .26 * t ** 3,
    t ** 2.15
  ];
  for (let i = 0; i < 5; i++) {
    const t = i / 5;
    const next = (i + 1) / 5;
    const a = edge(t, -1), b = edge(t, 1), c = edge(next, 1), d = edge(next, -1);
    triangle(a, b, c);
    if (i < 4) triangle(a, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const duneGrass = duneBlade();
const grassColors = [0x6a764a, 0x7d8955, 0x919263, 0xada16c, 0xb9a376];

function duneVegetation(add, length) {
  const clusters = [
    [-10.65, -2.50, .58, 15], [-9.55, -2.42, 1, 21], [-8.87, -1.96, .69, 13],
    [-9.85, -1.43, .44, 9], [-7.58, .67, .72, 17], [-7.01, 1.41, .83, 18],
    [-7.91, 1.73, .51, 10], [-8.57, 2.29, .41, 8], [-11.2, 1.18, .64, 13],
    [-12.12, .43, .93, 18], [-11.65, 2.19, .56, 11], [-10.83, .91, .39, 8]
  ];
  clusters.forEach(([x, z, size, blades], index) => {
    for (let i = 0; i < blades; i++) {
      const angle = i * 2.39996 + index * 1.17;
      const spread = .22 * size * Math.sqrt(i / blades);
      const bladeX = x + Math.sin(angle) * spread;
      const bladeZ = z + Math.cos(angle) * spread;
      const height = size * (.29 + ((i * 13 + index * 7) % 17) * .026);
      const curve = (.08 + ((i * 7 + index) % 9) * .027) * size;
      const yaw = angle * .58 + Math.PI / 3;
      add(duneGrass, grassColors[(i * 7 + index) % grassColors.length],
        bladeX, duneSurface(bladeX, bladeZ, length) - .025, bladeZ,
        .027 + (i % 5) * .006, height, curve, 0, yaw);
    }
  });
}

function palm(add, x, z, height, lean, seed, base = -0.35) {
  const segments = 8;
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) ** 2 * lean;
    const b = ((i + 1) / segments) ** 2 * lean;
    const rise = height / segments;
    const tilt = Math.atan2(a - b, rise);
    const radius = 0.36 - i * 0.023;
    const y = base + (i + 0.5) * rise;
    add(trunk, [0x82644b, 0x997557, 0x8c6b4c][(i + seed) % 3],
      x + (a + b) / 2, y, z, radius, Math.hypot(rise, b - a) + 0.045, radius, 0, 0, tilt);
    add(pole, 0x745943, x + a, y - rise * 0.43, z, radius * 1.04, 0.034, radius * 1.04, 0, 0, tilt);
  }
  const crownX = x + lean;
  const crownY = base + height;
  add(head, 0x52613b, crownX, crownY, z, 0.57, 0.62, 0.55);
  for (let i = 0; i < 3; i++) {
    const angle = i * 2.094 + seed;
    add(head, 0x795133, crownX + Math.sin(angle) * 0.24, crownY - 0.31, z + Math.cos(angle) * 0.22, 0.22, 0.3, 0.24);
  }
  for (let leaf = 0; leaf < 12; leaf++) {
    const upper = leaf >= 8;
    const yaw = leaf * (upper ? Math.PI / 2 : Math.PI / 4) + seed * 0.54;
    const length = height * (upper ? 0.39 : 0.51) + (leaf % 3) * 0.22;
    add(frond, [0x648f46, 0x487746, 0x77994c, 0x376645][(leaf + seed) % 4],
      crownX, crownY + (upper ? 0.22 : 0), z, length, length, length,
      upper ? -0.37 : 0.16 + (leaf % 3) * 0.067, yaw);
  }
}
const decking = new THREE.MeshLambertMaterial({ vertexColors: true });
decking.onBeforeCompile = shader => {
  const varying = 'varying vec3 plankPosition;\n';
  shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nplankPosition = position;');
  shader.fragmentShader = varying + shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    float grain = sin(plankPosition.z*91. + 1.8*sin(plankPosition.x*2.7 + plankPosition.z*7.));
    float streak = sin(plankPosition.z*37. + cos(plankPosition.x*1.6)*2.1);
    diffuseColor.rgb *= 1. + .018*grain + .028*streak;
  `);
};

function canopy(add, x, z, tint) {
  add(pole, 0xdac6a0, x, 0.91, z, 0.075, 2.45, 0.075);
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    const radius = 1.65;
    const vertices = [
      0, 0.41, 0,
      radius * Math.sin(angle), 0, radius * Math.cos(angle),
      radius * Math.sin(angle + Math.PI / 5), 0, radius * Math.cos(angle + Math.PI / 5)
    ];
    const panel = new THREE.BufferGeometry();
    panel.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    panel.computeVertexNormals();
    add(panel, i % 2 ? tint : 0xfff0ce, x, 1.92, z, 1, 1, 1);
  }
  add(head, 0xffe6a8, x, 2.36, z, 0.15, 0.16, 0.15);
}

function lounger(place, originX, originZ, tint, complexion, occupied) {
  const chair = facets(add => {
    for (const x of [-0.29, 0.29]) {
      add(box, 0x8e694a, x, -0.02, 0, 0.08, 0.35, 1.72);
      add(box, 0xba9466, x, 0.28, -0.55, 0.08, 0.09, 0.9, 0.55);
    }
    add(box, tint, 0, 0.16, 0.29, 0.63, 0.075, 1.1);
    add(box, tint, 0, 0.29, -0.49, 0.63, 0.07, 0.78, 0.5);
    if (!occupied) return;
    add(box, 0xffe6ab, 0, 0.29, 0.04, 0.39, 0.19, 0.37);
    add(box, complexion, 0, 0.43, -0.32, 0.38, 0.19, 0.49, 0.46);
    add(head, complexion, 0, 0.61, -0.62, 0.26, 0.28, 0.25);
    add(head, 0x473025, 0, 0.65, -0.67, 0.26, 0.18, 0.24);
    for (const side of [-1, 1]) {
      add(box, complexion, side * 0.12, 0.26, 0.42, 0.13, 0.13, 0.56);
      add(box, complexion, side * 0.24, 0.35, -0.12, 0.1, 0.12, 0.46, 0.28);
    }
  });
  // The foot of the chair points along local +Z, so one rotation faces the whole chair seaward.
  place(chair, 0xffffff, originX, 0, originZ, 1, 1, 1, 0, Math.PI / 2);
}

function beachgoer(add, x, z, complexion, shirt, waving = false) {
  for (const side of [-1, 1]) {
    add(box, complexion, x, 0.01, z + side * 0.11, 0.135, 0.69, 0.15, side * 0.12);
    add(box, 0x355566, x, 0.41, z + side * 0.10, 0.24, 0.32, 0.2);
  }
  add(box, shirt, x, 0.71, z, 0.25, 0.53, 0.4);
  add(head, complexion, x, 1.14, z, 0.3, 0.34, 0.26);
  add(head, 0x554036, x - 0.03, 1.24, z, 0.30, 0.18, 0.28);
  add(box, complexion, x + .02, 0.66, z + 0.23, .125, .48, .13, -0.32);
  add(box, complexion, x + .09, waving ? 1.07 : .66, z - .25, .125, .53, .13,
    waving ? -.62 : .28, 0, waving ? -.56 : 0);
}

function volleyball(add, x) {
  for (const z of [-2.7, 2.7]) add(pole, 0xf3ebd7, x, 0.8, z, .105, 2.3, .105);
  for (let column = 0; column <= 24; column++) {
    add(box, 0xfcf1dc, x, 1.43, (column / 24 - .5) * 5.4, .024, .79, .027);
  }
  for (let row = 0; row <= 5; row++) {
    add(box, 0xecf5ec, x, 1.03 + row * .165, 0, .04, row === 5 ? .074 : .024, 5.4);
  }
  for (const side of [-1, 1]) {
    add(box, 0xe9ebbd, x + side * 2.0, -0.342, 0, .052, .02, 6.55);
    add(box, 0xe9ebbd, x, -0.342, side * 3.25, 4.02, .02, .052);
  }
}

function beachMesh(group, build) {
  const mesh = new THREE.Mesh(facets(build), painted);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function volleyballRally(group, courtX, offset) {
  const players = [-1, 1].map((side, index) => {
    const root = new THREE.Group();
    group.add(root);
    beachMesh(root, add => {
      for (const z of [-.11, .11]) {
        add(box, skin[index + 1], 0, .01, z, .13, .70, .14);
        add(box, 0x273c55, 0, .42, z, .23, .36, .20);
      }
      add(box, fabric[index ? 3 : 0], 0, .74, 0, .26, .51, .42);
      add(head, skin[index + 1], 0, 1.14, 0, .29, .33, .28);
      add(head, 0x523b32, side * .06, 1.25, 0, .25, .16, .28);
    });
    const arms = beachMesh(root, add => {
      for (const z of [-.23, .23]) add(box, skin[index + 1], -side * .19, -.16, z * .86,
        .12, .46, .13, 0, 0, -side * .69);
    });
    arms.position.y = .93;
    return { root, arms, side };
  });
  const ball = beachMesh(group, add => {
    add(head, 0xf8ebc7, 0, 0, 0, .36, .36, .36);
    for (const y of [-.1, .1]) add(head, 0xebaa4c, 0, y, 0, .32, .055, .32);
  });
  return time => {
    const beat = (time + offset) / 1.23;
    const leg = Math.floor(beat);
    const phase = beat - leg;
    const direction = leg % 2 ? -1 : 1;
    const ballZ = -.48 * Math.cos(Math.PI * beat);
    ball.position.set(courtX + direction * (phase * 2 - 1) * 1.04,
      1.56 + 1.04 * 4 * phase * (1 - phase), ballZ);
    ball.rotation.z = beat * 3;
    for (const { root, arms, side } of players) {
      const contact = side === -direction ? phase : 1 - phase;
      const jump = Math.max(0, 1 - contact / .22) ** 2;
      root.position.set(courtX + side * (1.45 + .22 * (1 - jump)), .27 * jump,
        -.48 * Math.cos(Math.PI * (leg + Number(side === direction))));
      root.rotation.z = side * (.10 - .19 * jump);
      arms.rotation.z = -side * (.28 + 1.63 * jump);
    }
  };
}

function iceCreamStand(add, tint, complexion) {
  const x = -6.68;
  const z = -.45;
  add(box, 0x4caeba, x, .24, z, 1.55, 1.18, 2.32);
  add(box, 0xffe6c6, x, .87, z, 1.72, .12, 2.45);
  for (const side of [-1, 1]) {
    add(pole, 0xf4dab7, x + .54, 1.44, z + side * 1.02, .10, 1.34, .10);
    add(box, 0x328391, x - .69, 1.19, z + side * 1.01, .11, 1.65, .12);
  }
  for (let stripe = 0; stripe < 11; stripe++) {
    const color = stripe % 2 ? 0xfff0d7 : tint;
    const stripeZ = z + (stripe - 5) * .221;
    add(box, color, x, 2.00, stripeZ, 1.91, .08, .224, 0, 0, -.10);
    add(box, color, x + .93, 1.86, stripeZ, .09, .23, .224);
  }
  for (let i = 0; i < 3; i++) {
    const scoopZ = z + .34 + i * .24;
    add(pole, 0xb97f4f, x + .46, .99, scoopZ, .13, .18, .13);
    add(head, [0xffdb9c, 0xe87f95, 0xb6d890][i], x + .46, 1.12, scoopZ, .17, .18, .17);
  }
  beachgoer(add, x - 1.10, z -.33, complexion, 0xffe7c2);
  beachgoer(add, x + 1.32, z + .20, skin[2], 0x567eb4, true);
}

function barbecue(add, x, z, tint, complexion) {
  for (const side of [-1, 1]) {
    add(pole, 0x45424a, x + side * .24, .03, z + .13, .05, .72, .05, 0, 0, side * .22);
  }
  add(pole, 0x8e4242, x, .43, z, .83, .29, .83);
  add(pole, 0x3c393d, x, .59, z, .86, .06, .86);
  for (const offset of [-.24, -.12, 0, .12, .24]) {
    add(box, 0x97887b, x, .63, z + offset, .61, .027, .025);
  }
  for (const side of [-1, 1]) {
    add(head, 0x994e39, x + side * .17, .66, z, .17, .08, .31);
    add(head, 0xd97b49, x + side * .12, .65, z + .23, .12, .06, .10);
  }
  beachgoer(add, x - .69, z + .08, complexion, tint, true);
  beachgoer(add, x + .39, z - .89, skin[0], 0xf5dfaa);
  add(box, 0xe1bb85, x - .23, 1.01, z - .12, .51, .038, .046, 0, 0, -.71);
  add(box, 0x55999e, x + .91, -.12, z + .54, .58, .48, .45);
  add(box, 0xf6e6c4, x + .91, .15, z + .54, .62, .08, .48);
}

function grillSmoke(group, x, z) {
  const puffs = Array.from({ length: 4 }, () => {
    const puff = new THREE.Mesh(head, new THREE.MeshBasicMaterial({
      color: 0xf3e7d6, transparent: true, depthWrite: false
    }));
    group.add(puff);
    return puff;
  });
  return time => {
    puffs.forEach((puff, index) => {
      const phase = (time * .53 + index / puffs.length) % 1;
      puff.position.set(x - .42 * phase, .7 + phase * 1.57, z + .18 * Math.sin(phase * 4));
      puff.scale.setScalar(.12 + phase * .47);
      puff.material.opacity = .24 * Math.sin(Math.PI * phase);
    });
  };
}

function castleBuilders(group, x, z) {
  beachMesh(group, add => {
    sandcastle(add, x, z);
    add(pole, 0x38a6ad, x + .53, -.22, z -.52, .23, .24, .24);
    add(pole, 0xf0af45, x -.64, -.21, z + .29, .25, .27, .25);
  });
  const builders = [-1, 1].map((side, index) => {
    const root = new THREE.Group();
    root.position.set(x + side * .71, -.34, z + side * .24);
    group.add(root);
    const shade = skin[index ? 1 : 2];
    beachMesh(root, add => {
      add(box, fabric[index], side * .07, .16, 0, .32, .21, .29);
      for (const dz of [-.12, .12]) add(box, shade, side * .08, .09, dz, .38, .13, .12);
      add(box, index ? 0xee805b : 0x70b69b, 0, .36, 0, .27, .34, .31, 0, 0, side * .24);
      add(head, shade, -side * .06, .61, 0, .25, .27, .24);
      add(head, 0x624533, -side * .035, .70, 0, .26, .14, .25);
    });
    const arm = beachMesh(root, add => {
      add(box, shade, -side * .20, -.10, 0, .36, .09, .09, 0, 0, side * .33);
      add(box, 0xf4b94e, -side * .38, -.20, 0, .18, .036, .09, 0, 0, side * .59);
    });
    arm.position.set(-side * .10, .40, .12);
    return { arm, side };
  });
  return time => {
    for (const { arm, side } of builders) arm.rotation.z = side * (.16 + .58 * Math.sin(time * 2.65 + side));
  };
}

function swimmers(group, index) {
  const swimmer = new THREE.Group();
  group.add(swimmer);
  beachMesh(swimmer, add => {
    add(head, skin[index % 4], .08, .08, 0, .66, .22, .30);
    add(head, fabric[index % 4], -.39, .03, 0, .45, .18, .28);
    add(head, skin[index % 4], .46, .16, 0, .27, .29, .25);
    add(head, 0x593b2d, .43, .23, 0, .25, .16, .26);
  });
  const crawl = [-1, 1].map(side => {
    const arm = beachMesh(swimmer, add => {
      add(box, skin[index % 4], .25, 0, 0, .50, .09, .09);
      add(head, skin[index % 4], .52, .035, .02, .10, .09, .10);
    });
    arm.position.set(.20, .09, side * .17);
    return arm;
  });

  const splashGroup = new THREE.Group();
  splashGroup.position.set(11.9, -.31, -1.6);
  group.add(splashGroup);
  const waders = [-1, 1].map((side, i) => {
    const person = new THREE.Group();
    person.position.set(side * .75, 0, side * .29);
    splashGroup.add(person);
    const shade = skin[(index + i + 1) % 4];
    beachMesh(person, add => {
      add(head, fabric[(i + 1) % 4], 0, .09, 0, .29, .39, .37);
      add(head, shade, 0, .42, 0, .25, .29, .25);
      add(head, 0x544032, side * .04, .50, 0, .24, .16, .25);
    });
    const arm = beachMesh(person, add => {
      add(box, shade, -side * .19, -.04, 0, .38, .08, .087, 0, 0, side * .28);
    });
    arm.position.set(-side * .13, .17, .11);
    return { person, arm, side };
  });
  const droplets = Array.from({ length: 5 }, () => beachMesh(splashGroup, add => {
    add(head, 0xcdf4e9, 0, 0, 0, .054, .069, .054);
  }));
  return time => {
    const phase = time * 2.4 + index;
    const turn = phase * .27;
    swimmer.position.set(17.2 + 1.8 * Math.sin(turn), -.35 + .045 * Math.sin(phase * 2), 1.55 + 1.3 * Math.cos(turn));
    swimmer.rotation.y = Math.atan2(1.3 * Math.sin(turn), 1.8 * Math.cos(turn));
    crawl.forEach((arm, i) => {
      const stroke = phase + i * Math.PI;
      arm.rotation.z = stroke;
      arm.rotation.y = (i ? 1 : -1) * (.17 + .14 * Math.sin(stroke));
    });
    for (const { person, arm, side } of waders) {
      person.position.y = .10 + .065 * Math.sin(phase + side);
      arm.rotation.z = side * (.12 + .80 * Math.sin(phase * 1.6 + side));
    }
    droplets.forEach((drop, i) => {
      const arc = (time * .87 + i * .12) % 1;
      drop.position.set((arc - .5) * 1.25, .025 + (.24 + i * .037) * 4 * arc * (1 - arc), (i - 2) * .10);
    });
  };
}

function cruiseHull() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 3.95);
  shape.bezierCurveTo(-.55, 3.62, -1.32, 2.13, -1.40, .80);
  shape.bezierCurveTo(-1.55, -.46, -1.47, -2.70, -1.16, -3.09);
  shape.quadraticCurveTo(-.92, -3.32, 0, -3.32);
  shape.quadraticCurveTo(.92, -3.32, 1.16, -3.09);
  shape.bezierCurveTo(1.47, -2.70, 1.55, -.46, 1.40, .80);
  shape.bezierCurveTo(1.32, 2.13, .55, 3.62, 0, 3.95);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 7 });
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

const hull = cruiseHull();

function cruiseWake(route) {
  const geometry = new THREE.PlaneGeometry(7.5, 12);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { wakeTime: { value: 0 } }]),
    fog: true,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 wakeUv;
      void main() {
        wakeUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 wakeUv;
      uniform float wakeTime;
      void main() {
        float aft = 1.-wakeUv.y;
        float cross = abs(wakeUv.x-.5);
        float fade = smoothstep(0.,.09,aft)*(1.-smoothstep(.42,.99,aft));
        float edge = .10 + aft*.33 + .013*sin(aft*42. - wakeTime*2.);
        float bow = 1.-smoothstep(.008,.045,abs(cross-edge));
        float second = 1.-smoothstep(.008,.032,abs(cross-edge+.055));
        float speed = sin(aft*83.-wakeTime*4. + wakeUv.x*17.);
        float churn = (1.-smoothstep(.018,.11+aft*.14,cross))
                    * (1.-smoothstep(.22,.74,aft))*smoothstep(-.40,.77,speed);
        float flecks = sin(wakeUv.x*172.+sin(aft*65.))*sin(aft*155.-wakeTime*5.);
        float opacity = fade*(bow*.60+second*.22+churn*.56)*mix(.52,1.,smoothstep(-.35,.76,flecks));
        gl_FragColor = vec4(.73,.97,.94,clamp(opacity,0.,.7));
        #include <fog_fragment>
      }
    `
  });
  const wake = new THREE.Mesh(geometry, material);
  wake.position.set(0, .076, 5.7);
  route.add(wake);
  return material.uniforms.wakeTime;
}

function cruiseBoat(group, index) {
  const route = new THREE.Group();
  const vessel = new THREE.Group();
  group.add(route);
  route.add(vessel);
  const accent = index % 2 ? 0x274d77 : 0x237779;
  const white = 0xfff8ea;
  const metal = 0xc3d3d5;
  const varnish = 0xc69965;
  beachMesh(vessel, add => {
    add(hull, 0x88473f, 0, -.43, .04, .85, .27, .94);
    add(hull, accent, 0, -.17, 0, .94, .33, .985);
    add(hull, white, 0, .15, 0, 1, .47, 1);
    add(hull, 0xcda373, 0, .615, 0, 1.008, .053, 1.006);
    add(hull, varnish, 0, .664, 0, .955, .027, .963);
    // Stepped decks, with a glazed passenger saloon below the forward bridge.
    add(box, white, 0, .89, .04, 2.32, .42, 3.75);
    add(box, white, 0, 1.22, -.24, 1.97, .35, 3.00);
    add(box, varnish, 0, 1.42, -.14, 2.08, .066, 3.20);
    add(box, white, 0, 1.62, -.93, 1.74, .40, 1.52, -.08);
    add(box, 0x284d65, 0, 1.66, -1.708, 1.49, .19, .06, -.08);
    add(box, white, 0, 1.85, -.94, 1.95, .09, 1.70, -.08);
    for (const x of [-.50, 0, .50]) {
      add(box, metal, x, 1.66, -1.745, .045, .195, .026, -.08);
    }
    add(box, white, 0, .79, -2.61, .56, .24, .45);
    add(pole, metal, 0, .93, -3.18, .066, .42, .066);
    add(pole, accent, 0, 1.78, .70, .44, .68, .47, -.16);
    add(pole, 0x283b43, 0, 2.10, .65, .39, .13, .40, -.16);
    add(box, metal, 0, 2.08, -.89, .088, .58, .087);
    add(box, white, 0, 2.33, -.89, .66, .067, .092);
    add(head, white, -.34, 1.98, -.75, .24, .24, .24);
    add(pole, metal, 0, .95, 2.91, .04, .54, .04);
    add(box, index % 2 ? 0xe59a50 : 0xc9554e, .18, 1.15, 2.91, .34, .18, .025);
    for (const side of [-1, 1]) {
      add(box, 0x325565, side * 1.167, .92, .04, .036, .233, 3.49);
      add(box, 0x455f72, side * .993, 1.246, -.24, .034, .17, 2.75);
      add(box, 0x2d5168, side * .885, 1.67, -1.09, .033, .158, .80, -.08);
      for (let window = 0; window < 8; window++) {
        const z = .04 + (window - 3.5) * .42;
        add(box, white, side * 1.185, .92, z, .044, .24, .06);
        add(box, 0x809caa, side * 1.176, .996, z + .14, .036, .043, .17);
      }
      for (let window = 0; window < 6; window++) {
        const z = -.24 + (window - 2.5) * .44;
        add(box, white, side * 1.015, 1.24, z, .039, .18, .065);
        add(pole, 0x416579, side * 1.435, .38, z + .075, .125, .046, .125, 0, 0, Math.PI / 2);
      }
      add(head, 0xef9445, side * 1.13, 1.11, 1.17, .35, .29, 1.02);
      add(box, white, side * 1.19, 1.19, 1.16, .30, .085, .76);
      for (const height of [.74, .90]) {
        add(box, metal, side * 1.26, height, .41, .037, .033, 4.8);
        add(box, metal, side * .86, height, -2.60, .036, .033, 1.56, 0, side * .46);
        add(box, metal, side * 1.06, height, 2.91, .035, .031, .78, 0, -side * .63);
      }
      for (const z of [-1.97, -1.21, -.45, .31, 1.07, 1.83, 2.59])
        add(pole, white, side * 1.26, .78, z, .037, .29, .037);
      add(box, side < 0 ? 0xe75a43 : 0x57ab67, side * .94, 1.81, -1.27, .11, .13, .18);
    }
  });
  const wakeTime = cruiseWake(route);
  return time => {
    const phase = time * .47 + index * .91;
    route.position.set(26 + (Math.floor(index / 3) % 3) * 7.1 + 3.3 * Math.sin(phase * .29), -.33,
      (index % 2 ? -.6 : .9) + 2.5 * Math.cos(phase * .23));
    route.rotation.y = (index % 2 ? -.48 : .61) + .09 * Math.sin(phase * .30);
    vessel.position.y = .063 * Math.sin(phase * 2.2);
    vessel.rotation.x = .024 * Math.sin(phase * 2.2);
    vessel.rotation.z = .038 * Math.sin(phase * 1.55);
    wakeTime.value = time + index * .29;
  };
}

function boardRack(add, x, z, seed) {
  add(box, 0xab784b, x, -.25, z, 1.13, .18, 2.42);
  add(box, 0x926b4b, x - .27, .61, z, .12, .13, 2.43);
  for (let i = 0; i < 4; i++) {
    const along = z + (i - 1.5) * .54;
    add(head, fabric[(i + seed) % fabric.length], x + .11, .72, along, .22, 2.04 + (i % 3) * .19, .45, -.13, .18, -.21);
    add(box, 0xfff0ce, x + .21, .71, along, .06, .95, .058, -.13, 0, -.21);
  }
}

function sandcastle(add, x, z) {
  add(pole, 0xd4a365, x, -.12, z, .78, .43, .82);
  add(pole, 0xdec087, x, .19, z, .42, .24, .43);
  for (const side of [-1, 1]) {
    add(pole, 0xe0b57c, x + side * .47, -.16, z + .14, .26, .34, .27);
    add(box, 0xe4c18b, x + side * .47, .027, z + .14, .29, .095, .30);
  }
  add(pole, 0x997456, x, .43, z, .024, .43, .024);
  add(box, 0xeb7057, x, .56, z - .10, .032, .15, .20);
}

function beachMaterials(time, travel, loopLength) {
  const sand = new THREE.MeshLambertMaterial({ color: 0xdcb98a });
  const sea = new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 28, specular: 0x355d68 });
  for (const [material, isSea] of [[sand, false], [sea, true]]) {
    material.customProgramCacheKey = () => isSea ? 'beach-water' : 'beach-sand';
    material.onBeforeCompile = shader => {
      shader.uniforms.beachTime = time;
      shader.uniforms.beachTravel = travel;
      shader.uniforms.beachLoop = { value: loopLength };
      const uniforms = `
        varying vec2 coastline;
        uniform float beachTime;
        uniform float beachTravel;
        uniform float beachLoop;
        float alongShore(vec2 p) { return p.y * 6.2831853 / beachLoop; }
        float bankDepth(vec2 p) {
          float z = alongShore(p);
          return p.x - (7.85 + .51*sin(5.*z) + .27*sin(11.*z+.9));
        }
        float washCycle(float z) {
          return fract(beachTime*.28 + .11*sin(4.*z) + .055*sin(13.*z));
        }
        float washReach(float z, float cycle) {
          float push = smoothstep(.02,.31,cycle) * (1.-smoothstep(.31,.98,cycle));
          return push*(1.93+.26*sin(9.*z)+.14*sin(23.*z));
        }
        float breakPhase(vec2 p, float depth) {
          float z = alongShore(p);
          return depth*1.85+beachTime*2.35+.85*sin(7.*z+depth*.19)+.34*sin(19.*z);
        }
        float waveCrest(float phase) { return pow(.5+.5*cos(phase), 7.); }
      `;
      shader.vertexShader = uniforms + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        coastline = vec2(position.x, position.z + modelMatrix[3].z - beachTravel);
        ${isSea ? `
          float depth = bankDepth(coastline);
          float phase = breakPhase(coastline,depth);
          float shoal = smoothstep(0.,2.8,depth)*(1.-smoothstep(8.,26.,depth));
          transformed.y += .15*shoal*waveCrest(phase);
          transformed.y += .038*smoothstep(1.,12.,depth)*(.5+.5*sin(phase*.47 + 4.*alongShore(coastline)));
        ` : ''}
      `);
      shader.fragmentShader = uniforms + shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float z = alongShore(coastline);
        float bank = bankDepth(coastline);
        float cycle = washCycle(z);
        float reach = washReach(z,cycle);
        float washEdge = bank+reach+.12*sin(39.*z + beachTime*1.8)*reach;
        ${isSea ? `
          if (washEdge < 0.) discard;
          float depth = max(bank,0.);
          float phase = breakPhase(coastline,depth);
          float crest = waveCrest(phase);
          float shoal = exp(-depth*.13);
          vec3 water = mix(vec3(.28,.65,.44),vec3(.016,.44,.40),smoothstep(0.,3.7,depth));
          water = mix(water,vec3(.009,.17,.31),smoothstep(4.,38.,depth));
          water *= 1. + (.19*sin(phase)+.12*sin(phase*.49+z*4.))*shoal;
          float lacing = sin(27.*z + depth*8.)*sin(71.*z-depth*13.)
                       + .45*sin(143.*z+sin(depth*19.));
          float aa = max(.10,fwidth(phase));
          float breaking = smoothstep(.77-aa*.12,.97,crest+.15*lacing) * shoal;
          breaking *= smoothstep(.03,.65,.44+.34*sin(9.*z+.41*depth)+.20*sin(21.*z));
          float front = 1.-smoothstep(.035,.30+.12*sin(37.*z),washEdge);
          float wash = front * smoothstep(.03,.24,reach) * mix(.91,.34,smoothstep(.34,.91,cycle));
          float bubbles = smoothstep(.1,.84,lacing + .3*sin(washEdge*12.+beachTime*1.4))
                       * (1.-smoothstep(.1,1.35,washEdge)) * smoothstep(.02,.8,reach);
          float foam = clamp(max(breaking*smoothstep(-.40,.23,bank),wash)+bubbles*.34,0.,1.);
          float crossRipples = sin(53.*z-depth*5. + beachTime*1.4) + sin(29.*z+depth*7.-beachTime);
          float glint = smoothstep(1.37,1.93,crossRipples)*(.35+.65*crest);
          glint *= 1.-smoothstep(.35,2.4,fwidth(53.*z-depth*5.));
          vec3 wetGrain = vec3(.51,.34,.18) * (1. + .032*sin(z*93.+sin(coastline.x*31.))*sin(coastline.x*23.));
          float coverage = smoothstep(-1.5,.87,bank) * smoothstep(0.,.42,washEdge);
          diffuseColor.rgb = mix(wetGrain,water,coverage);
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.81,.94,.88),foam*.88) + .11*glint*coverage;
        ` : `
          float grain = sin(z*93. + sin(coastline.x*31.))*sin(coastline.x*23.);
          float lingering = max(reach, washReach(z,fract(cycle-.15))*.96);
          float wetSand = smoothstep(-.73,.14,bank+lingering);
          diffuseColor.rgb *= (1. + grain*.032) * mix(1.,.67,wetSand);
        `}
      `);
    };
  }
  return { sand, sea };
}

export function createBeach(segments, length, width) {
  const time = { value: 0 };
  const travel = { value: 0 };
  const loopLength = segments.length * length;
  const { sand, sea } = beachMaterials(time, travel, loopLength);
  const ground = new THREE.BoxGeometry(51, 0.25, length);
  ground.translate(-12.5, -0.48, 0);
  const duneGround = sculptDuneGround(length);
  const ocean = new THREE.PlaneGeometry(1, length, 96, 12);
  ocean.rotateX(-Math.PI / 2);
  const waterVertices = ocean.getAttribute('position');
  for (let i = 0; i < waterVertices.count; i++) {
    const across = waterVertices.getX(i) + 0.5;
    waterVertices.setX(i, 4.35 + 151 * across ** 2.7);
  }
  ocean.translate(0, -0.345, 0);
  const animations = [];
  const sections = segments.map((segment, index) => {
    const group = new THREE.Group();
    const layout = beachLayout[index % beachLayout.length];
    const zone = beachZone(index);
    const sandTile = new THREE.Mesh(layout === 'dunes' ? duneGround : ground, sand);
    sandTile.receiveShadow = true;
    group.add(sandTile, new THREE.Mesh(ocean, sea));
    const boardwalk = new THREE.Mesh(facets(add => {
      const planks = 20;
      for (let row = 0; row < planks; row++) {
        const z = ((row + 0.5) / planks - 0.5) * length;
        for (const side of [-1, 1]) {
          add(box, wood[(index + row * 3 + side + 1) % wood.length],
            side * width / 4, -0.071, z, width / 2 - 0.015, 0.142, length / planks - 0.018);
          add(box, 0x76513b, side * (width / 2 - 0.11), 0.003, z, 0.032, 0.012, 0.038);
        }
      }
      for (const side of [-1, 1]) {
        add(box, 0x81583e, side * (width / 2 + 0.10), -0.074, 0, 0.18, 0.19, length);
        for (const z of [-3.35, 1.65]) add(box, 0xa9774e, side * (width / 2 + 0.14), -0.15, z, 0.21, 0.57, 0.21);
      }
    }), decking);
    boardwalk.receiveShadow = true;
    group.add(boardwalk);
    const scenery = new THREE.Mesh(facets(add => {
      const tint = fabric[index % fabric.length];
      const complexion = skin[index % skin.length];
      beachHouses(add,index);
      add(dune, 0xc9a673, -21.2, -0.65, 0, 15, 2.4 + (index % 4) * 0.33, 17, 0, index * 0.19);
      add(dune, 0xddb780, -17.7, -0.63, 0.8, 8.3, 1.7 + (index % 3) * .2, 12.5);
      palm(add, -12.4 - (index % 3) * .58, index % 2 ? 2.25 : -2.05,
        3.65 + (index % 5) * .39, index % 2 ? .78 : -.62, index);
      palm(add, -15.25 - (index % 4) * .62, index % 2 ? -2.7 : 2.65,
        4.65 + (index % 4) * .36, index % 3 ? -.56 : 1.08, index + 4, .12);
      if (layout === 'dunes' || layout === 'picnic' || layout === 'loungers') {
        palm(add, -10.3, index % 2 ? -3.1 : 3.0, 3.15 + (index % 3) * .3, -.55, index + 9);
      }
      if (zone === 'harbor') beachHarbor(add, index, index === BEACH_PORTAL_SECTION);
      if (layout === 'loungers') {
        const x = -6.55 - (index % 3) * 0.27;
        const z = index % 2 ? -2.05 : 0.7;
        canopy(add, x, z, tint);
        lounger(add, x + 0.22, z + 0.94, tint, complexion, true);
        lounger(add, x - 0.11, z - 0.94, 0xf8e8bb, skin[(index + 2) % 4], index % 3 !== 2);
        add(box, fabric[(index + 2) % 4], x - 2.2, -0.34, z + 0.3, 0.83, 0.02, 1.66, 0, 0.31);
        add(head, 0xf6c759, x - 2.05, -0.13, z + 1.5, 0.38, 0.38, 0.38);
      } else if (layout === 'volleyball') {
        volleyball(add, -8.1);
      } else if (layout === 'ice cream') {
        iceCreamStand(add, tint, complexion);
      } else if (layout === 'barbecue') {
        canopy(add, -8.8, -1.50, tint);
        barbecue(add, -6.55, .28, tint, complexion);
      } else if (layout === 'surf') {
        boardRack(add, -7.2, -.84, index);
        beachgoer(add, -5.85, 1.32, complexion, tint, true);
        add(head, 0xf1c87d, -6.48, -.20, 2.4, .31, .29, .31);
        if (zone === 'beach') {
          add(head, 0xf0b249, 5.85, -.20, -.85, 2.5, .26, .66, 0, .32);
          add(box, 0xf4eee2, 5.79, -.054, -.85, .27, .03, .57, 0, .32);
        }
      } else if (layout === 'picnic') {
        canopy(add, -8.15, -1.1, tint);
        for (const z of [-1.32, .94]) {
          add(box, 0xb87d53, -8.15, .12, z, 1.55, .095, .33);
          for (const side of [-.57, .57]) add(box, 0x8d664c, -8.15 + side, -.12, z, .1, .41, .12);
        }
        add(box, 0xcd9e70, -8.15, .43, -.2, 1.74, .13, 1.18);
        add(box, 0xeb7057, -8.15, .506, -.2, .47, .023, 1.19);
        add(pole, 0xa6643f, -8.28, .65, .05, .26, .26, .26);
        add(pole, 0xfff0cc, -7.91, .61, -.52, .11, .17, .11);
        beachgoer(add, -6.5, .83, complexion, tint);
      } else if (layout === 'lifeguard') {
        // Lifeguard hut, ladder and pennant above the loungers.
        const x = -9.1;
        for (const dx of [-1.04, 1.04]) for (const z of [-1, 1]) {
          add(box, 0x99704d, x + dx, 0.61, z, 0.15, 1.93, 0.17);
        }
        add(box, 0xe7d8b8, x, 1.45, 0, 2.6, 0.13, 2.5);
        add(box, 0x79b9ba, x, 2.07, -0.25, 2.08, 1.17, 1.56);
        add(box, 0x295771, x + 1.05, 2.24, -0.25, 0.035, 0.44, 1);
        add(box, 0xf3dbb1, x, 2.77, -0.25, 2.52, 0.18, 2.11, 0, 0, 0.08);
        add(pole, 0xf6e8cd, x - 1.1, 3.2, -0.79, 0.05, 1.25, 0.05);
        add(box, 0xeb6551, x - 0.83, 3.66, -0.79, 0.55, 0.26, 0.03);
        for (let step = 0; step < 6; step++) {
          add(box, 0xb48a62, x + 0.55, step * 0.24, 2.15 - step * 0.18, 0.68, 0.09, 0.25);
        }
        add(pole, 0xf3e7d8, x + 1.14, 1.75, .58, .48, .11, .48, 0, 0, Math.PI / 2);
      } else {
        duneVegetation(add, length);
        for (const [x, z] of [[5.24, -2.78], [5.82, -2.45], [5.16, -1.91]]) {
          add(dune, 0xa49c85, x, -.23, z, .65, .35, .59, .25, z);
        }
      }
      for (let shell = 0; shell < 5; shell++) {
        const x = 4.65 + ((shell * 7 + index * 3) % 11) * 0.17;
        const z = ((index * 7 + shell * 9) % 27) / 3 - 4.5;
        add(head, shell % 2 ? 0xf6e8c9 : 0xd99677, x, -0.33, z, 0.14, 0.06, 0.11, 0, shell);
      }
    }), painted);
    scenery.castShadow = scenery.receiveShadow = true;
    group.add(scenery);
    let animate;
    if (layout === 'volleyball') animate = volleyballRally(group, -8.1, index * .31);
    if (layout === 'barbecue') animate = grillSmoke(group, -6.55, .28);
    if (layout === 'picnic') animate = castleBuilders(group, -5.82, 2.37);
    if (zone === 'beach' && layout === 'dunes') {
      const builders = new THREE.Group();
      builders.position.set(5.17, 0, 1.55);
      builders.rotation.y = Math.PI / 2;
      group.add(builders);
      animate = castleBuilders(builders, 0, 0);
    }
    if (zone === 'beach' && (index % 3 === 1 || index % 7 === 0)) {
      const swim = swimmers(group, index);
      swim(0);
      animations.push({ segment, animate: swim });
    }
    if (index % 3 === 2 && index < 12) {
      const cruise = cruiseBoat(group, index);
      cruise(0);
      animations.push({ segment, animate: cruise });
    }
    if (animate) {
      animate(0);
      animations.push({ segment, animate });
    }
    segment.add(group);
    return group;
  });
  return {
    sections,
    update(distance, dt) {
      time.value += dt;
      travel.value = (travel.value + distance) % loopLength;
      if (dt > 0) {
        for (const { segment, animate } of animations) {
          if (segment.visible) animate(time.value);
        }
      }
    },
    reset() { travel.value = 0; }
  };
}
