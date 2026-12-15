import * as THREE from '../../../core/three.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SkeletonUtils } from 'three/addons/utils/SkeletonUtils.js';

const modelUrl = new URL('../../../../dieu-de-la-mort-v2.glb', import.meta.url);
const loader = new GLTFLoader();
let reaperAsset;

function loadReaper() {
  reaperAsset ??= loader.loadAsync(modelUrl.href).then(({ scene, animations }) => {
    const bounds = new THREE.Box3().setFromObject(scene);
    const size = bounds.getSize(new THREE.Vector3());
    if (!Number.isFinite(size.y) || size.y <= 0) {
      throw new Error('Le modèle du Faucheur a une hauteur invalide.');
    }
    const walk = THREE.AnimationClip.findByName(animations, 'Marche');
    if (!walk || walk.duration <= 0) throw new Error('Animation Marche introuvable.');
    const scale = 2.4 / size.y;
    const center = bounds.getCenter(new THREE.Vector3());
    scene.scale.setScalar(scale);
    scene.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
    scene.traverse(object => {
      if (object.isMesh) object.castShadow = object.receiveShadow = true;
    });
    scene.updateMatrixWorld(true);
    return { scene, walk };
  }).catch(error => {
    console.warn('[Runner Ruins] Impossible de charger le modèle du Faucheur.', error);
  });
  return reaperAsset;
}

export function createRuinedReaper(phase) {
  const group = new THREE.Group();
  group.name = 'Pale reaper';
  let updateWalk = () => {};
  loadReaper().then(asset => {
    if (!asset) return;
    const { scene, walk } = asset;
    const model = SkeletonUtils.clone(scene);
    group.add(model);
    const mixer = new THREE.AnimationMixer(model);
    const action = mixer.clipAction(walk).play();
    updateWalk = time => {
      action.time = (time + phase) % walk.duration;
      mixer.update(0);
    };
    updateWalk(0);
  });
  return { group, update: time => updateWalk(time) };
}
