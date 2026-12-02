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
  return { renderer, scene, camera, avatars: [], visible: null, height: 0 };
}

function shape(profile) {
  return new THREE.LatheGeometry(profile.map(([radius, along]) => new THREE.Vector2(radius, along)), 12);
}

const torsoShape = shape([[0, 0], [.65, 0], [.9, .16], [.74, .44], [.92, .74], [1, .86], [.57, 1], [0, 1]]);
const upperLimb = shape([[0, 0], [.63, 0], [.77, .14], [1, .63], [.85, .91], [0, 1]]);
const lowerLimb = shape([[0, 0], [.51, 0], [.69, .2], [1, .66], [.79, .93], [0, 1]]);
const oval = new THREE.SphereGeometry(1, 12, 8);
const block = new THREE.BoxGeometry(1, 1, 1);
const up = new THREE.Vector3(0, 1, 0);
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
  const highlight = material(0xf7a267);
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
    thigh: part(upperLimb, pants),
    shin: part(lowerLimb, preset.shorts ? skin : pants),
    knee: part(oval, preset.shorts ? skin : pants),
    shoulder: part(oval, preset.longSleeves ? shirt : skin),
    upperArm: part(upperLimb, preset.longSleeves ? shirt : skin),
    elbow: part(oval, skin),
    forearm: part(lowerLimb, skin),
    hand: part(oval, skin),
    foot: part(oval, shoe),
    sole: part(oval, trim)
  }));
  const weight = part(block, support);
  return { root, hips, torso, neck, head, limbs, pants, highlight, weight };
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

function poseAvatar(model, { joints, farLeg, highlight, weight, footLift }) {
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
    limb.thigh.material = near && highlight === 'thigh' ? model.highlight : model.pants;
    segment(limb.thigh, legKnee, hip, z, 4.9);
    segment(limb.shin, legAnkle, legKnee, z, 3.5);
    place(limb.knee, legKnee, z, 3.7, 3.5, 3.75);
    place(limb.shoulder, shoulderPoint, z * 1.15, 3.2, 3.25, 3.3);
    segment(limb.upperArm, armElbow, shoulderPoint, z * 1.45, 2.85);
    place(limb.elbow, armElbow, z * 1.45, 2.35, 2.4, 2.4);
    segment(limb.forearm, armHand, armElbow, z * 1.45, 2.2);
    place(limb.hand, armHand, z * 1.45, 2.25, 2.65, 2);
    const lift = near ? footLift : 0;
    const heel = [legAnkle[0] + 2.9, legAnkle[1] + 1.8 - lift * 2.4];
    place(limb.foot, heel, z, 5.2, 2.55, 2.75);
    place(limb.sole, [heel[0], heel[1] + 1.15], z, 5.1, 1.25, 2.8);
    limb.foot.rotation.z = limb.sole.rotation.z = lift * .9;
  });
  model.weight.visible = Boolean(weight);
  if (weight) place(model.weight, hand, 7, 8, 3.5, 3.5);
}

export function drawExerciseAvatar(context, pose, avatar, top, height) {
  if (unavailable) return false;
  if (!studio) {
    try {
      studio = createStudio();
    } catch {
      unavailable = true;
      return false;
    }
  }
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
  if (studio.height !== height) {
    renderer.setSize(456, height * 3, false);
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    studio.height = height;
  }
  camera.position.set(76, -(top + height / 2), 350);
  renderer.render(scene, camera);
  context.drawImage(renderer.domElement, 0, top, 152, height);
  return true;
}
