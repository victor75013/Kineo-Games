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

// Give each batch its own bounds while sharing the source GPU buffers.
// Three r128 tests the geometry's sphere, ignoring instance transforms.
export function batchSnowParts(group, source = snowGeometry, material = snowMaterial) {
  const parts = group.children.filter(child => child.geometry === source);
  if (parts.length < 2) return;
  const batch = createSnowBatch(source, material, parts.length, i => {
    const part = parts[i];
    part.updateMatrix();
    return part.matrix;
  });
  batch.receiveShadow = parts[0].receiveShadow;
  group.remove(...parts);
  group.add(batch);
}

export function createSnowBatch(source, material, count, matrixAt) {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(source.index);
  for (const [name, attribute] of Object.entries(source.attributes)) geometry.setAttribute(name, attribute);
  const batch = new THREE.InstancedMesh(geometry, material, count);
  const bounds = new THREE.Box3(), box = new THREE.Box3();
  if (!source.boundingBox) source.computeBoundingBox();
  for (let i = 0; i < count; i++) {
    const matrix = matrixAt(i);
    bounds.union(box.copy(source.boundingBox).applyMatrix4(matrix));
    batch.setMatrixAt(i, matrix);
  }
  geometry.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
  batch.frustumCulled = true;
  return batch;
}
