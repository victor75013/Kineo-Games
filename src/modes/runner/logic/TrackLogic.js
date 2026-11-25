/* --------------------------------------------------
   Fichier : src/modes/runner/logic/TrackLogic.js
   Rôle    : Défilement infini de la piste de course
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

import { RUNNER_CONFIG } from '../config/config.js';
import { createTrackSegments } from '../entities/TrackMesh.js';
import { createRunnerFires } from '../entities/RunnerFires.js';

export function createTrackLogic(scene) {
  const segments = createTrackSegments();
  const fires = createRunnerFires(scene, segments, RUNNER_CONFIG.trackWidth / 2);
  segments.forEach(seg => {
    seg.visible = false;
    scene.add(seg);
  });

  return {
    setNight: fires.setEnabled,
    updateFires: fires.update,
    setVisible(visible) {
      segments.forEach(segment => { segment.visible = visible; });
    },

    update(distance) {
      segments.forEach(segment => {
        segment.position.z += distance;
        if (segment.position.z > RUNNER_CONFIG.segmentLength) {
          segment.position.z -= RUNNER_CONFIG.segmentLength * RUNNER_CONFIG.segmentCount;
        }
      });
    }
  };
}

