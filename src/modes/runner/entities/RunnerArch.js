import { batchSnowParts, createSnowBatch } from './ScenerySnow.js';
import { SceneryGroup, freezeLocalMatrix } from './SceneryGroup.js';
import * as THREE from '../../../core/three.js';
import { addValleyMonolith } from './ValleyMonolith.js';
import { addTimberGate } from './TimberGate.js';
import { addOvergrownRampart } from './OvergrownRampart.js';
import { addBannerGate } from './BannerGate.js';

const cableMaterial = new THREE.MeshLambertMaterial({ color: 0x224b35 });
const bulbMaterial = new THREE.MeshBasicMaterial();
const lightGeometry = new THREE.SphereGeometry(0.1, 8, 6);
const garlandLights = [0xff4a48, 0xffcb55, 0x7ae4ba, 0xbadfff]
  .map(color => new THREE.Color(color));
const icicleGeometry = new THREE.ConeGeometry(1, 1, 5);
icicleGeometry.rotateZ(Math.PI);
const iceMaterial = new THREE.MeshPhongMaterial({ color: 0xb9e4f5, emissive: 0x10232b, shininess: 85 });

function addIcicle(group, x, y, z, length) {
  const icicle = new THREE.Mesh(icicleGeometry, iceMaterial);
  icicle.position.set(x, y - length / 2, z);
  icicle.scale.set(length * 0.13, length, length * 0.11);
  icicle.receiveShadow = true;
  group.add(icicle);
}

function hangIcicles(group, y, halfWidth, halfDepth) {
  const lengths = [0.26, 0.49, 0.31, 0.62, 0.34, 0.44, 0.22];
  for (const side of [-1, 1]) {
    lengths.forEach((length, index) => {
      const x = (index - 3) * halfWidth * 0.29 + side * 0.13;
      addIcicle(group, x, y, side * (halfDepth - 0.04), length);
    });
    for (const offset of [-0.63, 0, 0.55]) {
      addIcicle(group, side * (halfWidth - 0.04), y, offset * halfDepth, 0.28 + Math.abs(offset) * 0.28);
    }
  }
}

export function createRunnerArch(index, trackWidth) {
  const group = new SceneryGroup();
  const halfTrack = trackWidth / 2;

  switch (index) {
    case 0: addOvergrownRampart(group, halfTrack); break;
    case 1: addTimberGate(group, halfTrack); break;
    case 2: addValleyMonolith(group, halfTrack); break;
    case 3: addBannerGate(group, halfTrack); break;
  }

  const snow = group.userData.snowLayer;
  if (snow) {
    if (index === 1) hangIcicles(snow, 6.56, halfTrack + 2.35, .91);
    if (index === 2) hangIcicles(snow, 6.34, halfTrack + 2.85, 1.06);
    if (index === 3) {
      for (const side of [-1, 1]) {
        for (let i = -4; i <= 4; i++) {
          const t = i * Math.PI / 15;
          addIcicle(snow, (halfTrack + .12) * Math.sin(t), 2.39 + 3.26 * Math.cos(t),
            side * .88, .22 + ((i + 5) % 3) * .1);
        }
      }
    }
    const [offset, shoulder, rise, wrapWidth, wrapDepth] = [
      [0.41, 2.85, 3.60, 0.84, 1.26],
      [0.67, 7.04, 0, 1.04, 1.26],
      [1.16, 7.19, 0, 1.49, 1.41],
      [0.67, 2.39, 3.78, 0.91, 1.38]
    ][index];
    const span = halfTrack + offset;
    const spine = [
      new THREE.Vector3(-span, 0.65, 0),
      new THREE.Vector3(-span, shoulder - 0.75, 0)
    ];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      spine.push(new THREE.Vector3(rise ? -span * Math.cos(Math.PI * t) : span * (2 * t - 1),
        shoulder + rise * Math.sin(Math.PI * t), 0));
    }
    spine.push(new THREE.Vector3(span, shoulder - 0.75, 0), new THREE.Vector3(span, 0.65, 0));
    const arch = new THREE.CatmullRomCurve3(spine);
    const points = Array.from({ length: 145 }, (_, i) => {
      const t = i / 144;
      const point = arch.getPointAt(t);
      const tangent = arch.getTangentAt(t);
      const angle = t * Math.PI * 18 + Math.PI / 2;
      const radial = wrapWidth * Math.cos(angle);
      point.x -= tangent.y * radial;
      point.y += tangent.x * radial;
      point.z = wrapDepth * Math.sin(angle);
      return point;
    });
    const curve = new THREE.CatmullRomCurve3(points);
    const cable = new THREE.TubeGeometry(curve, 192, 0.045, 5, false);
    snow.add(new THREE.Mesh(cable, cableMaterial));
    const matrix = new THREE.Matrix4().makeScale(1, 1.25, 1);
    const bulbs = createSnowBatch(lightGeometry, bulbMaterial, 55, i => {
      const t = i / 54;
      const point = curve.getPoint(t);
      point.z += 0.09 * Math.sin(t * Math.PI * 18 + Math.PI / 2);
      return matrix.setPosition(point);
    });
    for (let i = 0; i < bulbs.count; i++) bulbs.setColorAt(i, garlandLights[i % garlandLights.length]);
    snow.add(bulbs);
    batchSnowParts(snow);
    batchSnowParts(snow, icicleGeometry, iceMaterial);
  }

  for (const child of group.children) child.traverse(freezeLocalMatrix);
  return group;
}
