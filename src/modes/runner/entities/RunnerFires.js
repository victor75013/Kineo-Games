import * as THREE from '../../../core/three.js';
import { SceneryGroup } from './SceneryGroup.js';

const stoneGeometry = new THREE.IcosahedronGeometry(1, 0);
const logGeometry = new THREE.CylinderGeometry(0.075, 0.09, 0.68, 7);
const flameGeometry = new THREE.ConeGeometry(0.24, 0.82, 7);
const darkStone = new THREE.MeshLambertMaterial({ color: 0x74675b });
const charredWood = new THREE.MeshLambertMaterial({ color: 0x4e2f22 });
const ember = new THREE.MeshBasicMaterial({ color: 0xff7431 });
const flame = new THREE.MeshBasicMaterial({ color: 0xffc65d });

export function createRunnerFires(scene, segments, halfTrack, waterGaps) {
  const fires = [];
  const transform = new THREE.Object3D();
  segments.forEach((segment, index) => {
    if (index % 3 === 2) return;
    const side = index % 2 ? 1 : -1;
    const fire = new SceneryGroup();
    const z = index % 3 === 0 ? -1.7 : 1.6;
    fire.position.set(side * (halfTrack + 0.75), -0.09, waterGaps.includes(segment) ? Math.sign(z) * 3.5 : z);
    fire.visible = false;
    segment.add(fire);
    const stones = new THREE.InstancedMesh(stoneGeometry, darkStone, 6);
    stones.receiveShadow = true;
    transform.rotation.set(0, 0, 0);
    transform.scale.set(0.13, 0.095, 0.12);
    for (let stone = 0; stone < stones.count; stone++) {
      const angle = stone * Math.PI / 3;
      transform.position.set(Math.cos(angle) * 0.37, 0.07, Math.sin(angle) * 0.37);
      transform.updateMatrix();
      stones.setMatrixAt(stone, transform.matrix);
    }
    const logs = new THREE.InstancedMesh(logGeometry, charredWood, 2);
    transform.position.set(0, 0.11, 0);
    transform.scale.setScalar(1);
    for (const [i, angle] of [-0.6, 0.65].entries()) {
      transform.rotation.set(Math.PI / 2, 0, angle, 'YXZ');
      transform.updateMatrix();
      logs.setMatrixAt(i, transform.matrix);
    }
    fire.add(stones, logs);
    const flames = new THREE.Group();
    flames.position.y = 0.15;
    const orange = new THREE.Mesh(flameGeometry, ember);
    orange.position.y = 0.39;
    const core = new THREE.Mesh(flameGeometry, flame);
    core.position.set(-0.065, 0.29, 0.045);
    core.scale.set(0.65, 0.75, 0.68);
    core.rotation.z = 0.2;
    flames.add(orange, core);
    fire.add(flames);
    fires.push({ fire, flames, segment, phase: index * 2.17, intensity: 0, z: 0 });
  });

  const lights = Array.from({ length: Math.min(4, fires.length) }, () => new THREE.PointLight(0xffa154, 1, 12, 1));
  let enabled = false;
  let time = 0;

  return {
    setEnabled(value) {
      if (enabled === value) return;
      enabled = value;
      fires.forEach(({ fire }) => { fire.visible = value; });
      if (value) scene.add(...lights);
      else scene.remove(...lights);
    },
    update(dt, cameraZ) {
      if (!enabled) return;
      time += dt;
      for (const source of fires) {
        const { fire, flames, segment, phase } = source;
        const flicker = Math.sin(time * 9 + phase) * 0.07 + Math.sin(time * 15 - phase) * 0.04;
        flames.scale.set(1 + flicker * 0.4, 1 + flicker, 1 - flicker * 0.3);
        flames.rotation.z = Math.sin(time * 4 + phase) * 0.09;
        source.intensity = 1.6 + flicker * 2.2;
        source.z = segment.position.z + fire.position.z;
      }
      fires.sort((a, b) => Math.abs(a.z - cameraZ + 8) - Math.abs(b.z - cameraZ + 8));
      lights.forEach((light, index) => {
        const { fire, intensity } = fires[index];
        fire.getWorldPosition(light.position);
        light.position.y += 0.97;
        light.intensity = intensity;
      });
    }
  };
}
