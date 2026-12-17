import * as THREE from '../../../core/three.js';

function silhouette(points) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], index) => {
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

const wingGeometry = silhouette([
  [0, 0.17], [0.62, 0.32], [1.02, 0.24], [1.63, 0.08], [1.73, -0.03],
  [1.47, -0.08], [1.62, -0.18], [1.37, -0.17], [1.48, -0.27],
  [1.19, -0.23], [1.28, -0.34], [0.92, -0.33], [0.58, -0.22], [0, -0.19]
]);
const tailGeometry = silhouette([
  [0, -0.2], [0.26, -0.81], [0.12, -0.89], [-0.12, -0.89], [-0.26, -0.81]
]);
const bodyGeometry = new THREE.IcosahedronGeometry(1, 1);
const beakGeometry = new THREE.ConeGeometry(0.068, 0.16, 5);
const wingMaterial = new THREE.MeshLambertMaterial({ color: 0x574638, side: THREE.DoubleSide });
const tailMaterial = new THREE.MeshLambertMaterial({ color: 0x40362c, side: THREE.DoubleSide });
const bodyMaterial = new THREE.MeshLambertMaterial({ color: 0x493c31 });
const neckMaterial = new THREE.MeshLambertMaterial({ color: 0xaf8b55 });
const beakMaterial = new THREE.MeshLambertMaterial({ color: 0xbe9148 });

export function createEagleFlight(scene, camera, heightAt) {
  const eagle = new THREE.Group();
  const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  body.scale.set(0.22, 0.24, 0.58);
  const head = new THREE.Mesh(bodyGeometry, neckMaterial);
  head.scale.set(0.145, 0.15, 0.2);
  head.position.set(0, 0.075, -0.49);
  const beak = new THREE.Mesh(beakGeometry, beakMaterial);
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 0.04, -0.69);
  const tail = new THREE.Mesh(tailGeometry, tailMaterial);
  eagle.add(body, head, beak, tail);

  const wings = [-1, 1].map(side => {
    const pivot = new THREE.Group();
    pivot.position.x = side * 0.12;
    const wing = new THREE.Mesh(wingGeometry, wingMaterial);
    wing.scale.x = side;
    pivot.add(wing);
    eagle.add(pivot);
    return pivot;
  });
  eagle.visible = false;
  scene.add(eagle);

  let wait = 0;
  let elapsed = 0;
  let duration = 1;
  let direction = 1;
  let altitude = 0;
  let depth = 0;
  let span = 0;

  function reset() {
    eagle.visible = false;
    wait = 3.5 + Math.random() * 7;
  }

  function update(dt) {
    if (!eagle.visible) {
      wait -= dt;
      if (wait > 0) return;
      direction = Math.random() < 0.5 ? -1 : 1;
      altitude = 12.5 + Math.random() * 1.8;
      depth = -33 - Math.random() * 11;
      // Start beyond the frustum, including widescreen and camera pullback.
      const halfView = Math.tan(camera.fov*Math.PI/360)*camera.aspect;
      span = Math.max(54,(camera.position.z-depth+8)*halfView+14);
      duration = 2*span/(14+Math.random()*2);
      elapsed = 0;
      eagle.visible = true;
    } else {
      elapsed += dt;
    }

    const progress = elapsed / duration;
    if (progress >= 1) {
      eagle.visible = false;
      wait = 8 + Math.random() * 12;
      return;
    }

    const arc = Math.sin(Math.PI * progress);
    const z = depth - 5 * arc;
    const ground = Math.max(heightAt(z-5),heightAt(z),heightAt(z+5));
    eagle.position.set(direction * span * (2*progress-1), ground + altitude + 1.55*arc, z);
    eagle.rotation.y = -direction * (Math.PI / 2 - 0.14 * Math.cos(Math.PI * progress));
    eagle.rotation.z = Math.sin(progress * Math.PI * 2) * 0.11;
    const cycle = elapsed % 2.9;
    const flap = cycle < 0.95 ? Math.sin(cycle * Math.PI * 4.2) * Math.sin(cycle / 0.95 * Math.PI) * 0.5 : 0;
    wings[0].rotation.z = -(0.1 + flap);
    wings[1].rotation.z = 0.1 + flap;
  }

  function prepareMaterials(preview) {
    preview.add(new THREE.Mesh(wingGeometry, wingMaterial), new THREE.Mesh(bodyGeometry, bodyMaterial));
  }

  return { reset, update, prepareMaterials };
}
