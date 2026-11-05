/* --------------------------------------------------
   Fichier : src/modes/runner/entities/TrackMesh.js
   Rôle    : Création et assemblage des éléments 3D de la piste (sol, lignes, piliers)
   Qui le modifie : Direction Artistique 3D / Modeleur Runner
-------------------------------------------------- */

import * as THREE from '../../../core/three.js';
import { RUNNER_CONFIG } from '../config/config.js';
import { RUNNER_THEME } from '../theme/theme.js';

export function createTrackSegments() {
  const segments = [];
  const matA = new THREE.MeshLambertMaterial({ color: RUNNER_THEME.track.floorA });
  const matB = new THREE.MeshLambertMaterial({ color: RUNNER_THEME.track.floorB });
  const matLine = new THREE.MeshBasicMaterial({ color: RUNNER_THEME.track.line });
  const matPillar = new THREE.MeshLambertMaterial({ color: RUNNER_THEME.track.pillar });

  const segGeo = new THREE.BoxGeometry(
    RUNNER_CONFIG.trackWidth,
    RUNNER_CONFIG.trackHeight,
    RUNNER_CONFIG.segmentLength
  );
  const lineGeo = new THREE.BoxGeometry(0.08, 0.02, RUNNER_CONFIG.segmentLength * 0.6);
  const pillarGeo = new THREE.BoxGeometry(1, 2, 1);

  for (let i = 0; i < RUNNER_CONFIG.segmentCount; i++) {
    const group = new THREE.Group();
    const floor = new THREE.Mesh(segGeo, i % 2 ? matA : matB);
    floor.position.y = -0.2;
    group.add(floor);

    for (const x of RUNNER_CONFIG.linePositionsX) {
      const line = new THREE.Mesh(lineGeo, matLine);
      line.position.set(x, 0.01, 0);
      group.add(line);
    }

    for (const x of RUNNER_CONFIG.pillarPositionsX) {
      const pillar = new THREE.Mesh(pillarGeo, matPillar);
      pillar.scale.y = 0.6 + Math.random() * 1.6;
      pillar.position.set(x, pillar.scale.y, 0);
      group.add(pillar);
    }

    group.position.z = RUNNER_CONFIG.segmentLength - i * RUNNER_CONFIG.segmentLength;
    segments.push(group);
  }

  return segments;
}

