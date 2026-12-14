import { crossingZ } from '../logic/Wildlife.js';
import * as THREE from '../../../core/three.js';

const shape = new THREE.IcosahedronGeometry(1, 1);
const skin = new THREE.MeshLambertMaterial({ color: 0x628535 });
const throat = new THREE.MeshLambertMaterial({ color: 0xe0c679 });
const iris = new THREE.MeshLambertMaterial({ color: 0xe1a346 });
const pupil = new THREE.MeshLambertMaterial({ color: 0x211e14 });

function createToad() {
  const group = new THREE.Group();

  function part(material, x, y, z, width, height, depth) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    group.add(mesh);
    return mesh;
  }

  part(skin, 0, 0.21, -0.05, 0.31, 0.21, 0.38);
  part(throat, 0, 0.16, 0.25, 0.24, 0.12, 0.16);
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = part(skin, side * 0.28, 0.13, -0.15, 0.15, 0.13, 0.24);
    legs.push(leg);
    part(skin, side * 0.18, 0.08, 0.23, 0.09, 0.07, 0.14);
    part(skin, side * 0.17, 0.32, 0.18, 0.12, 0.12, 0.13);
    part(iris, side * 0.18, 0.35, 0.27, 0.075, 0.067, 0.048);
    part(throat, side*.185,.377,.317,.016,.016,.012);
    part(pupil, side * 0.18, 0.35, 0.308, 0.047, 0.024, 0.017);
  }

  return { group, legs };
}

export function createRainToads(segments, trackHalfWidth) {
  const toads = [];
  for (const [index, segment] of segments.entries()) {
    if (!segment.userData.kangaroo) continue;

    const side = index % 3 === 0 ? -1 : 1;
    const { group, legs } = createToad();
    group.visible = false;
    group.position.x = side * (trackHalfWidth + 0.65);
    group.position.z = crossingZ;
    group.rotation.y = -side * Math.PI / 2;
    segment.add(group);
    toads.push({ segment, group, legs, side });
  }

  const clamp = value => Math.max(0, Math.min(1, value));

  return {
    setVisible(visible) {
      for (const { group } of toads) group.visible = visible;
    },
    update(reducedMotion) {
      for (const { segment, group, legs, side } of toads) {
        const edge = trackHalfWidth + 0.65;
        const progress = !reducedMotion ? clamp((segment.position.z + 40) / 30) : 0;
        const step = progress * 5;
        const stride = step % 1;
        const travel = (Math.floor(step) + stride * stride * (3 - 2 * stride)) / 5;

        const lift = reducedMotion ? 0 : 4 * stride * (1 - stride);
        const x = side * (edge * (1 - 2 * travel));
        const ground = -0.1 * clamp((Math.abs(x) - trackHalfWidth) / 0.4);
        group.position.x = x;
        group.position.y = ground + lift * 0.43;
        group.scale.y = 1 + 0.12 * lift;
        for (const leg of legs) leg.rotation.x = 0.65 * lift;
      }
    }
  };
}
