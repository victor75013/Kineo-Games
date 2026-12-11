import * as THREE from '../../../core/three.js';
import { RUNNER_CHARACTERS } from '../../runner/theme/wardrobe.js';

let studio;
let unavailable = false;

function createStudio() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-76, 76, 60, -60, 1, 500);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8c9398, 1.1));
  const key = new THREE.DirectionalLight(0xffeddb, .85);
  key.position.set(-90, 110, 150);
  scene.add(key);
  const props = {};
  for (const kind of ['mat', 'step', 'chair']) {
    const group = new THREE.Group();
    scene.add(group);
    props[kind] = group;
  }
  const add = (kind, x, y, z, width, height, depth, color) => {
    const mesh = new THREE.Mesh(block, new THREE.MeshStandardMaterial({
      color: new THREE.Color(color).convertSRGBToLinear(), roughness: .95
    }));
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    props[kind].add(mesh);
  };
  add('mat', 76, -113, 0, 122, 2, 28, 0x567177);
  add('step', 107.5, -100, 0, 39, 24, 26, 0x927a62);
  add('chair', 61, -77, 0, 31, 3, 23, 0x886e5b);
  add('chair', 47, -58, 0, 3, 37, 23, 0x886e5b);
  for (const x of [49, 73]) for (const z of [-9, 9]) {
    add('chair', x, -95, z, 3, 34, 3, 0x62564c);
  }
  return { renderer, scene, camera, props, avatars: [], visible: null, height: 0 };
}

function shape(profile) {
  return new THREE.LatheGeometry(profile.map(([radius, along]) => new THREE.Vector2(radius, along)), 12);
}

const torsoShape = shape([[0, 0], [.65, 0], [.9, .16], [.74, .44], [.92, .74], [1, .86], [.57, 1], [0, 1]]);
const upperLimb = shape([[0, 0], [.63, 0], [.77, .14], [1, .63], [.85, .91], [0, 1]]);
const oval = new THREE.SphereGeometry(1, 12, 8);
const block = new THREE.BoxGeometry(1, 1, 1);
const up = new THREE.Vector3(0, 1, 0);
const rings = 9;
const sides = 12;
const pressure = new THREE.Color(0xf7a267).convertSRGBToLinear();

function skinMesh(parent) {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .88, side: THREE.DoubleSide
  }));
  const count = rings * sides;
  for (const name of ['position', 'color']) {
    mesh.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  }
  const indices = [];
  for (let ring = 0; ring < rings - 1; ring++) {
    for (let side = 0; side < sides; side++) {
      const a = ring * sides + side;
      const b = ring * sides + (side + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  mesh.geometry.setIndex(indices);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

function bend(mesh, [a, b, c], depth, widths, firstColor, lastColor, effort = 0) {
  const pos = mesh.geometry.attributes.position;
  const colors = mesh.geometry.attributes.color;
  const color = firstColor.clone();
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    const [start, end] = t <= .5 ? [a, b] : [b, c];
    const mix = (t * 2) % 1;
    const local = i === 4 || i === rings - 1 ? 1 : mix;
    const tangent = i === 4 ? [c[0] - a[0], c[1] - a[1]] : [end[0] - start[0], end[1] - start[1]];
    const length = Math.hypot(...tangent) || 1;
    const x = start[0] + (end[0] - start[0]) * local;
    const y = start[1] + (end[1] - start[1]) * local;
    color.copy(t <= .5 ? firstColor : lastColor);
    if (t <= .5) color.lerp(pressure, effort * .75);
    for (let j = 0; j < sides; j++) {
      const theta = j * Math.PI * 2 / sides;
      const r = widths[i];
      const n = Math.cos(theta) * r / length;
      const index = i * sides + j;
      pos.setXYZ(index, x - tangent[1] * n, -(y + tangent[0] * n), depth + Math.sin(theta) * r);
      colors.setXYZ(index, color.r, color.g, color.b);
    }
  }
  pos.needsUpdate = colors.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}
const vector = new THREE.Vector3();

function createAvatar(index) {
  const preset = RUNNER_CHARACTERS[index];
  const root = new THREE.Group();
  const material = hex => new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex).convertSRGBToLinear(),
    roughness: .88
  });
  const skin = material(preset.skin ?? 0xe5aa75);
  const shirt = material(preset.shirt);
  const pants = material(preset.pants);
  const hair = material(preset.hair);
  const trim = material(0xe4ddca);
  const shoe = material(0x515b59);
  const eye = material(0x2d2926);
  const elastic = material(0x5d8a70);
  const support = material(0x384148);

  function part(geometry, surface, parent = root) {
    const mesh = new THREE.Mesh(geometry, surface);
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
  const torso = part(torsoShape, shirt);
  const neck = part(upperLimb, skin);
  const head = new THREE.Group();
  root.add(head);
  detail(head, skin, .7, -.1, 0, 4.8, 6.2, 4.2);
  detail(head, skin, 2, -2.6, .2, 3.2, 3.4, 3.5);
  detail(head, skin, 5, -.8, 1.6, 1.25, 1.25, 1.3);
  detail(head, skin, -2.4, -.4, 3.6, 1.35, 1.85, .8);
  detail(head, eye, 3.1, .8, 3.7, .55, .4, .45);
  detail(head, eye, 3.1, 1.73, 3.62, 1, .23, .36);
  detail(head, eye, 3.1, .8, -3.7, .55, .4, .45);
  detail(head, eye, 3.1, 1.73, -3.62, 1, .23, .36);
  detail(head, eye, 4.15, -2.15, 2.95, .65, .18, .34);
  detail(head, hair, -.9, 3.7, -.45, 5, 3.2, 4.65);
  detail(head, hair, -3.2, 1.8, -.3, 2.6, 3.75, 4.25);
  if (index === 0 || index === 1) {
    const rear = index === 0 ? [[-6, 4, 0, 3.6], [-8, 6, 1, 2.7], [-8, 3, 2, 2.9]]
      : [[-5, 3.5, 0, 2.1], [-7, 1.4, -.5, 2.3], [-8, -1.1, -.4, 2]];
    for (const [x, y, z, size] of rear) detail(head, hair, x, y, z, size, size, size);
  } else {
    detail(head, hair, 1, 5.3, 1.6, 2.8, 1.55, 2.7);
    detail(head, hair, 3, 4.4, .2, 1.9, 1.6, 2.1);
    if (index === 3) detail(head, hair, 2.4, -3.4, 1, 2.6, 1.45, 2.7);
  }

  const limbs = [-1, 1].map(() => ({
    leg: skinMesh(root),
    arm: skinMesh(root),
    hand: part(oval, skin),
    foot: part(oval, shoe),
    sole: part(oval, trim)
  }));
  const weight = part(block, support);
  const band = part(upperLimb, elastic);
  return { root, hips, torso, neck, head, limbs, pants, shirt, skin, preset, weight, band };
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

function poseAvatar(model, { joints, farLeg, weight, footLift, bilateral, effort = 0, prop }) {
  const [head, shoulder, hip, knee, ankle, elbow, hand] = joints;
  const headCenter = [head[0], head[1] + 6];
  const { hips, torso, neck, limbs } = model;
  place(hips, hip, 0, 6.1, 4.9, 6);
  segment(torso, hip, shoulder, 0, 6.4, 6.5);
  segment(neck, shoulder, headCenter, 0, 2.7);
  model.head.position.set(headCenter[0], -headCenter[1], 0);
  model.head.rotation.z = Math.atan2(hip[0] - shoulder[0], hip[1] - shoulder[1]);

  limbs.forEach((limb, index) => {
    const near = index === 1;
    const z = near ? 4.6 : -4.6;
    const [legKnee, legAnkle] = near ? [knee, ankle] : farLeg;
    const shoulderPoint = [shoulder[0] + (near ? 1 : -2), shoulder[1] + 1];
    const armElbow = near ? elbow : [elbow[0] - 4, elbow[1] - 2];
    const armHand = near ? hand : [hand[0] - 6, hand[1] - 3];
    const legEffort = near || bilateral ? effort : 0;
    bend(limb.leg, [hip, legKnee, legAnkle], z, [.1, 5.2, 4.9, 4.2, 3.65, 3.7, 3.2, 2.45, .2],
      model.pants.color, model.preset.shorts ? model.skin.color : model.pants.color, legEffort);
    bend(limb.arm, [shoulderPoint, armElbow, armHand], z * 1.26,
      [.2, 3.5, 3.15, 2.75, 2.55, 2.55, 2.25, 1.9, .2],
      model.preset.longSleeves ? model.shirt.color : model.skin.color, model.skin.color);
    place(limb.hand, armHand, z * 1.45, 2.25, 2.65, 2);
    const lift = near ? footLift : 0;
    const heel = [legAnkle[0] + 2.9, legAnkle[1] + 1.8 - lift * 2.4];
    place(limb.foot, heel, z, 5.2, 2.55, 2.75);
    place(limb.sole, [heel[0], heel[1] + 1.15], z, 5.1, 1.25, 2.8);
    limb.foot.rotation.z = limb.sole.rotation.z = lift * .9;
  });
  model.weight.visible = Boolean(weight);
  if (weight) place(model.weight, hand, 7, 8, 3.5, 3.5);
  model.band.visible = prop === 'band';
  if (model.band.visible) segment(model.band, [16, 110], ankle, 4.6, 1.1);
}

export function drawExerciseModel(context, pose, avatar, top, height, view) {
  if (unavailable) return false;
  try {
    studio ??= createStudio();
    renderModel(context, pose, avatar, top, height, view);
    return true;
  } catch (error) {
    unavailable = true;
    console.warn('Le rendu 3D des exercices est indisponible.', error);
    return false;
  }
}

function renderModel(context, pose, avatar, top, height, view) {
  const { renderer, scene, camera, avatars } = studio;
  if (!avatars[avatar]) {
    avatars[avatar] = createAvatar(avatar);
    scene.add(avatars[avatar].root);
  }
  const model = avatars[avatar];
  if (studio.visible) studio.visible.root.visible = false;
  model.root.visible = true;
  studio.visible = model;
  poseAvatar(model, pose);
  studio.props.mat.visible = pose.training || pose.prop === 'mat' || pose.prop === 'band';
  studio.props.step.visible = pose.prop === 'step';
  studio.props.chair.visible = pose.prop === 'chair';
  if (studio.height !== height) {
    renderer.setSize(456, height * 3, false);
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    studio.height = height;
  }
  const turn = view === 'front' ? Math.PI / 2 : view === 'back' ? -Math.PI / 2 : 0;
  const centerY = -(top + height / 2);
  camera.position.set(76 + Math.sin(turn) * 350, centerY, Math.cos(turn) * 350);
  camera.lookAt(76, centerY, 0);
  renderer.render(scene, camera);
  context.drawImage(renderer.domElement, 0, top, 152, height);
}
