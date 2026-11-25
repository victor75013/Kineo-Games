import * as THREE from '../../../core/three.js';

const muscleAssets = new URL('../../../../assets/coaching/art/muscles-ecorche.json', import.meta.url);

function decodeAttribute(encoded, ArrayType) {
  return new ArrayType(Uint8Array.from(atob(encoded), character => character.charCodeAt(0)).buffer);
}

function createMuscleMesh(part, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(decodeAttribute(part.positions, Int16Array), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(decodeAttribute(part.normals, Int8Array), 3, true));
  geometry.setAttribute('color', new THREE.BufferAttribute(decodeAttribute(part.colors, Uint8Array), 4, true));
  geometry.setIndex(new THREE.BufferAttribute(decodeAttribute(part.indices, Uint16Array), 1));
  return new THREE.Mesh(geometry, material);
}

export async function drawMusclePreviews(buttons) {
  let renderer;
  try {
    const response = await fetch(muscleAssets);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const muscles = await response.json();

    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.outputEncoding = THREE.sRGBEncoding;
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1.18, 1.18, 1.18, -1.18, 0.1, 20);
    camera.position.set(0.85, 0.15, 5);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0xfff1e6, 0x705556, 1.12));
    const light = new THREE.DirectionalLight(0xffeee4, 1.25);
    light.position.set(-3, 4, 5);
    scene.add(light);

    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
    try {
      for (const button of buttons) {
        const canvas = button.querySelector('canvas');
        const context = canvas.getContext('2d');
        if (!context) continue;

        const model = new THREE.Group();
        for (const part of muscles[button.dataset.muscle]) {
          model.add(createMuscleMesh(part, material));
        }

        try {
          const bounds = new THREE.Box3().setFromObject(model);
          const center = bounds.getCenter(new THREE.Vector3());
          const size = bounds.getSize(new THREE.Vector3());
          const scale = 2 / Math.max(size.x, size.y, size.z);
          model.scale.setScalar(scale);
          if (button.dataset.muscle === 'ischio-jambiers') model.rotation.y = Math.PI;
          model.position.copy(center.multiplyScalar(-scale).applyEuler(model.rotation));
          scene.add(model);
          renderer.setSize(canvas.width, canvas.height, false);
          renderer.render(scene, camera);
          context.drawImage(renderer.domElement, 0, 0);
          canvas.hidden = false;
        } finally {
          scene.remove(model);
          model.children.forEach(mesh => mesh.geometry.dispose());
        }
      }
    } finally {
      material.dispose();
    }
  } catch (error) {
    // Les boutons restent utilisables si les aperçus ne peuvent pas être affichés.
    console.warn('Aperçus anatomiques indisponibles.', error);
  } finally {
    if (renderer) {
      renderer.dispose();
      renderer.forceContextLoss();
    }
  }
}
