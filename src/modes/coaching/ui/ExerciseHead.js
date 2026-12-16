import * as THREE from '../../../core/three.js';

// Heads are sculpted from one sphere. Directions are in head space: +x looks
// forward, +y up and z towards the ears. Lengths match the exercise drawing units.
const center = new THREE.Vector3(.5, .2, 0);
const radii = [5, 5.8, 4.45];
const geometries = new Map();

const smooth = (edge0, edge1, value) => {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};
const bump = (value, middle, width) => Math.exp(-(((value - middle) / width) ** 2));

function facePoint(d, female, target) {
  const { x: dx, y: dy, z: dz } = d;
  let x = center.x + dx * radii[0];
  let y = center.y + dy * radii[1];
  let z = center.z + dz * radii[2];

  // Narrow jaw, tucked nape and a forward chin.
  const below = Math.max(0, -dy);
  z *= 1 - (female ? .24 : .18) * below ** 1.2;
  if (dx < 0) x -= dx * .34 * below * radii[0];
  x += .55 * Math.max(0, dx) * below;
  if (dy < -.55) y -= (dy + .55) * (female ? .5 : .4);

  // Flatten the front of the face, then add the features on top.
  if (x > 4.55) x = 4.55 + (x - 4.55) * .42;
  const front = smooth(.3, .72, dx);
  const side = Math.abs(dz);
  const nose = 1.45 * smooth(.2, -.2, dy) ** 1.25 * (dy > -.25 ? 1 : bump(dy, -.25, .045))
    * bump(dz, 0, .1 + smooth(.2, -.25, dy) * .05);
  const brow = .32 * bump(dy, .28, .07) * smooth(.62, .2, side);
  const sockets = -.5 * bump(dy, .14, .08) * bump(side, .34, .11);
  const cheeks = .22 * bump(dy, -.08, .12) * bump(side, .5, .14);
  const lips = (.42 * bump(dy, -.41, .045) + .36 * bump(dy, -.51, .045) - .12 * bump(dy, -.46, .018))
    * bump(dz, 0, .19);
  const chin = (female ? .38 : .5) * bump(dy, -.7, .09) * bump(dz, 0, .26);
  x += front * (nose + brow + sockets + cheeks + lips + chin);
  return target.set(x, y, z);
}

function directions(geometry) {
  const position = geometry.attributes.position;
  return Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).normalize());
}

export function headGeometry(female, skin, lip) {
  const key = `${female}`;
  if (!geometries.has(key)) {
    const geometry = new THREE.SphereGeometry(1, 72, 54);
    const point = new THREE.Vector3();
    directions(geometry).forEach((d, i) => {
      facePoint(d, female, point);
      geometry.attributes.position.setXYZ(i, point.x, point.y, point.z);
    });
    geometry.computeVertexNormals();
    geometries.set(key, geometry);
  }
  const geometry = geometries.get(key).clone();
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  const color = new THREE.Color();
  directions(new THREE.SphereGeometry(1, 72, 54)).forEach((d, i) => {
    const mouth = smooth(.6, .75, d.x) * bump(d.z, 0, .15) * Math.max(bump(d.y, -.41, .04), bump(d.y, -.51, .045));
    const blush = .25 * smooth(.4, .7, d.x) * bump(d.y, -.1, .1) * bump(Math.abs(d.z), .5, .12);
    color.copy(skin).lerp(lip, Math.min(1, mouth * 1.25 + blush * .4));
    colors.set([color.r, color.g, color.b], i * 3);
  });
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function lumps(p, frequency) {
  const a = Math.sin(p.x * frequency + Math.sin(p.z * frequency * 1.7) * .8);
  const b = Math.sin(p.y * frequency * 1.13 + 1.7 + Math.sin(p.x * frequency * .6));
  const c = Math.sin(p.z * frequency * .87 + 2.3 + Math.sin(p.y * frequency * 1.4) * .6);
  return Math.sqrt(Math.abs(a * b * c));
}

// Builds a hair surface over the head: coverage(d) chooses where hair grows,
// thickness(d) how far it stands out and curl the size of the locks.
function shell(female, coverage, thickness, curl) {
  const geometry = new THREE.SphereGeometry(1, 72, 54);
  const position = geometry.attributes.position;
  const point = new THREE.Vector3();
  const out = new THREE.Vector3();
  const grown = directions(geometry).map((d, i) => {
    const amount = coverage(d);
    facePoint(d, female, point);
    out.copy(point).sub(center).normalize();
    const texture = curl ? curl.depth * lumps(point, curl.frequency) : 0;
    // Bare areas sink under the skin so the hairline fades in without steps.
    point.addScaledVector(out, -.35 + amount * (.42 + thickness(d) + texture));
    position.setXYZ(i, point.x, point.y, point.z);
    return amount > .02;
  });
  const index = geometry.index.array;
  const kept = [];
  for (let i = 0; i < index.length; i += 3) {
    if (grown[index[i]] || grown[index[i + 1]] || grown[index[i + 2]]) kept.push(index[i], index[i + 1], index[i + 2]);
  }
  geometry.setIndex(kept);
  geometry.computeVertexNormals();
  return geometry;
}

function hairline(d, forehead = .5) {
  const line = d.x > .45 ? forehead
    : d.x > -.15 ? .12 + (d.x + .15) / .6 * (forehead - .12)
    : d.x > -.45 ? -.5 + (d.x + .45) / .3 * .62
    : -.5;
  return smooth(line, line + .1, d.y);
}

function blob(radius, frequency, depth, seed) {
  const geometry = new THREE.IcosahedronGeometry(radius, 4);
  const position = geometry.attributes.position;
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    const scale = 1 + depth * (lumps(point.clone().addScalar(seed), frequency) - .5);
    position.setXYZ(i, point.x * scale, point.y * scale, point.z * scale);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function taperedTube(points, from, to, frequency) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)));
  const tubular = 48;
  const radial = 16;
  const geometry = new THREE.TubeGeometry(curve, tubular, 1, radial, false);
  const position = geometry.attributes.position;
  const point = new THREE.Vector3();
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const middle = curve.getPointAt(t);
    const radius = from + (to - from) * t ** .8;
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      point.fromBufferAttribute(position, k).sub(middle);
      const wave = 1 + .18 * Math.sin(j * 1.9 + t * frequency) * Math.sin(t * 9 + j);
      point.multiplyScalar(radius * wave).add(middle);
      position.setXYZ(k, point.x, point.y, point.z);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function createHead({ look, skin, hair, hairLight, hairDark, accent }) {
  const head = new THREE.Group();
  const female = Boolean(look.female);
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    head.add(mesh);
    return mesh;
  };
  const lip = skin.color.clone().lerp(new THREE.Color(0x9c4d45).convertSRGBToLinear(), .38);
  add(headGeometry(female, skin.color, lip), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }));

  const small = new THREE.SphereGeometry(1, 20, 14);
  const eyeWhite = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xeee8df).convertSRGBToLinear(), roughness: .3 });
  const iris = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x2b1f17).convertSRGBToLinear(), roughness: .2 });
  for (const side of [-1, 1]) {
    add(small, eyeWhite, 4.15, 1.02, side * 1.46).scale.set(.6, .5, .6);
    add(small, iris, 4.66, 1.02, side * 1.5).scale.set(.16, .36, .36);
    const brow = add(small, hairDark, 4.72, 1.86, side * 1.45);
    brow.scale.set(.34, .2, .82);
    brow.rotation.y = side * -.25;
    const ear = add(small, skin, -.75, -.1, side * 4.05);
    ear.scale.set(1.05, 1.55, .5);
    ear.rotation.z = .15;
  }

  if (look.hair === 'puff') {
    // Hair pulled back into a large curly puff.
    add(shell(female, d => hairline(d, .52), () => .22, { frequency: 3, depth: .08 }), hair);
    add(blob(3.7, 1.25, .42, 1), hair, -4.3, 5.2, 0);
    add(blob(2.6, 1.6, .4, 4), hairLight, -2.9, 6.9, .4);
    add(new THREE.TorusGeometry(1.6, .38, 10, 24), accent ?? hairDark, -2.6, 4.3, 0).rotation.set(0, Math.PI / 2, -.75);
  } else if (look.hair === 'ponytail') {
    add(shell(female, d => hairline(d, .4), d => .35 + .25 * smooth(.2, .8, d.y), { frequency: 2.4, depth: .12 }), hair);
    add(taperedTube([[-4.4, 4.6], [-7.2, 5], [-9.6, 3.2], [-10.8, .4], [-10.2, -2.8]], 1.9, .3, 14), hair);
    add(taperedTube([[-4.4, 4.4, .6], [-7, 4.3, 1], [-9, 2], [-9.6, -1.2, -.6]], 1.1, .2, 10), hairLight);
    add(new THREE.TorusGeometry(1.3, .32, 10, 24), hairDark, -4.6, 4.5, 0).rotation.set(0, Math.PI / 2, .9);
    // A loose lock in front of each ear.
    for (const side of [-1, 1]) add(taperedTube([[2.6, 3.6, side * 3.9], [2.9, 1.4, side * 4.1], [2.4, -.6, side * 4]], .55, .15, 6), hair);
  } else if (look.hair === 'curls') {
    add(shell(female, d => hairline(d, .46), d => .8 + .6 * smooth(-.2, .7, d.y) - .4 * smooth(.3, .8, d.x), { frequency: 2.1, depth: .8 }), hair);
    add(shell(female, d => hairline(d, .6) * smooth(.15, .55, d.y), d => 1.1 + .4 * smooth(.2, .8, d.y) - .5 * smooth(.3, .8, d.x), { frequency: 1.8, depth: .8 }), hairLight);
  } else {
    add(shell(female, d => hairline(d, .5), d => .35 + .3 * smooth(.2, .8, d.y) - .25 * smooth(.3, .8, d.x), { frequency: 3.6, depth: .5 }), hair);
  }

  if (look.beard) {
    const beard = d => {
      const lower = smooth(.05, -.15, d.y) * smooth(-.45, -.2, d.x);
      const mouth = smooth(.62, .74, d.x) * bump(d.z, 0, .2) * bump(d.y, -.46, .07);
      const cheek = smooth(.55, .75, d.x) * smooth(-.32, -.18, d.y);
      return Math.max(0, lower - mouth * 1.4 - cheek);
    };
    add(shell(female, beard, () => .12, { frequency: 6, depth: .22 }), hair);
  }
  return head;
}
