import * as THREE from '../core/three.js';
import { THEME } from '../theme.js';

const SEG_LEN = 10;
const SEG_COUNT = 14;

export function createTrack(scene) {
  const segments = [];
  const matA = new THREE.MeshLambertMaterial({ color: THEME.track.floorA });
  const matB = new THREE.MeshLambertMaterial({ color: THEME.track.floorB });
  const matLine = new THREE.MeshBasicMaterial({ color: THEME.track.line });
  const matPillar = new THREE.MeshLambertMaterial({ color: THEME.track.pillar });
  const segGeo = new THREE.BoxGeometry(8, 0.4, SEG_LEN);
  const lineGeo = new THREE.BoxGeometry(0.08, 0.02, SEG_LEN * 0.6);
  const pillarGeo = new THREE.BoxGeometry(1, 2, 1);

  for (let i = 0; i < SEG_COUNT; i++) {
    const group = new THREE.Group();
    const floor = new THREE.Mesh(segGeo, i % 2 ? matA : matB);
    floor.position.y = -0.2;
    group.add(floor);

    for (const x of [-1.25, 1.25]) {
      const line = new THREE.Mesh(lineGeo, matLine);
      line.position.set(x, 0.01, 0);
      group.add(line);
    }

    for (const x of [-5.5, 5.5]) {
      const pillar = new THREE.Mesh(pillarGeo, matPillar);
      pillar.scale.y = 0.6 + Math.random() * 1.6;
      pillar.position.set(x, pillar.scale.y, 0);
      group.add(pillar);
    }

    group.position.z = SEG_LEN - i * SEG_LEN;
    scene.add(group);
    segments.push(group);
  }

  return {
    setVisible(visible) {
      segments.forEach(segment => { segment.visible = visible; });
    },

    update(distance) {
      segments.forEach(segment => {
        segment.position.z += distance;
        if (segment.position.z > SEG_LEN) {
          segment.position.z -= SEG_LEN * SEG_COUNT;
        }
      });
    }
  };
}
