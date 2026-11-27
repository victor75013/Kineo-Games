import * as THREE from '../../../core/three.js';

const shape = new THREE.IcosahedronGeometry(1, 1);
const skin = new THREE.MeshLambertMaterial({ color: 0x667342 });
const throat = new THREE.MeshLambertMaterial({ color: 0xa39b6c });
const iris = new THREE.MeshLambertMaterial({ color: 0xc79b45 });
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
    part(pupil, side * 0.18, 0.35, 0.308, 0.047, 0.024, 0.017);
  }

  return { group, legs };
}

export function createRainToads(segments, waterSegments, trackHalfWidth) {
  const toads = [];
  for (const [index, segment] of segments.entries()) {
    if (index % 2 !== 1 || waterSegments.has(segment)) continue;
    const crossing = index % 4 === 3;
    const side = index % 3 === 0 ? -1 : 1;
    const { group, legs } = createToad();
    group.visible = false;
    group.position.x = side * (trackHalfWidth + 0.65);
    group.position.z = crossing ? 0 : 1.8;
    group.rotation.y = -side * Math.PI / 2;
    segment.add(group);
    toads.push({ segment, group, legs, index, crossing, side });
  }

  const clamp = value => Math.max(0, Math.min(1, value));

  return {
    setVisible(visible) {
      for (const { group } of toads) group.visible = visible;
    },
    update(time, reducedMotion) {
      for (const { segment, group, legs, index, crossing, side } of toads) {
        const edge = trackHalfWidth + 0.65;
        const progress = crossing && !reducedMotion ? clamp((segment.position.z + 40) / 30) : 0;
        const step = progress * 5;
        const stride = step % 1;
        const travel = (Math.floor(step) + stride * stride * (3 - 2 * stride)) / 5;
        const sideHop = crossing ? 0 : Math.sin(time * 4 + index);
        const lift = reducedMotion ? 0 : crossing ? 4 * stride * (1 - stride) : Math.max(0, sideHop) ** 2;
        const x = side * (edge * (1 - 2 * travel) + (crossing || reducedMotion ? 0 : 0.38 * Math.cos(time * 2 + index)));
        const ground = -0.1 * clamp((Math.abs(x) - trackHalfWidth) / 0.4);
        group.position.x = x;
        group.position.y = ground + lift * (crossing ? 0.43 : 0.22);
        group.scale.y = 1 + 0.12 * lift;
        for (const leg of legs) leg.rotation.x = 0.65 * lift;
      }
    }
  };
}
