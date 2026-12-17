import { SceneryGroup } from './SceneryGroup.js';
import * as THREE from '../../../core/three.js';

const snowGeometry = new THREE.IcosahedronGeometry(1, 1);
const snowMaterial = new THREE.MeshLambertMaterial({ color: 0xf2f8ff });

export function addSnowPatch(group, x, y, z, width, height, depth, angle = 0) {
  const patch = new THREE.Mesh(snowGeometry, snowMaterial);
  patch.position.set(x, y, z);
  patch.scale.set(width, height, depth);
  patch.rotation.z = angle;
  patch.receiveShadow = true;
  group.add(patch);
}

export function addSnowLayer(group) {
  const layer = new SceneryGroup();
  layer.visible = false;
  group.userData.snowLayer = layer;
  group.add(layer);
  return layer;
}
