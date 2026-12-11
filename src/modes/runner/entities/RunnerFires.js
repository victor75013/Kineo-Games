import * as THREE from '../../../core/three.js';

const stoneGeometry = new THREE.IcosahedronGeometry(1, 0);
const logGeometry = new THREE.CylinderGeometry(0.075, 0.09, 0.68, 7);
const flameGeometry = new THREE.ConeGeometry(0.24, 0.82, 7);
const darkStone = new THREE.MeshLambertMaterial({ color: 0x74675b });
const charredWood = new THREE.MeshLambertMaterial({ color: 0x4e2f22 });
const ember = new THREE.MeshBasicMaterial({ color: 0xff7431 });
const flame = new THREE.MeshBasicMaterial({ color: 0xffc65d });

export function createRunnerFires(scene, segments, halfTrack, waterGaps) {
  const fires = [];
  segments.forEach((segment, index) => {
    if (index % 3 === 2) return;
    const side = index % 2 ? 1 : -1;
    const fire = new THREE.Group();
    const z = index % 3 === 0 ? -1.7 : 1.6;
    fire.position.set(side * (halfTrack + 0.75), -0.09, waterGaps.includes(segment) ? Math.sign(z) * 3.5 : z);
    fire.visible = false;
    segment.add(fire);
    for (let stone = 0; stone < 6; stone++) {
      const angle = stone * Math.PI / 3;
      const mesh = new THREE.Mesh(stoneGeometry, darkStone);
      mesh.scale.set(0.13, 0.095, 0.12);
      mesh.position.set(Math.cos(angle) * 0.37, 0.07, Math.sin(angle) * 0.37);
      mesh.receiveShadow = true;
      fire.add(mesh);
    }
    for (const angle of [-0.6, 0.65]) {
      const log = new THREE.Mesh(logGeometry, charredWood);
      log.position.y = 0.11;
      log.rotation.set(Math.PI / 2, 0, angle, 'YXZ');
      fire.add(log);
    }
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
