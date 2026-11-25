/* --------------------------------------------------
   Fichier : src/modes/runner/logic/TrackLogic.js
   Rôle    : Défilement infini de la piste de course
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

import { RUNNER_CONFIG } from '../config/config.js';
import { createTrackSegments } from '../entities/TrackMesh.js';
import { createRunnerFires } from '../entities/RunnerFires.js';

export function createTrackLogic(scene) {
  const { segments, setSnow } = createTrackSegments();
  const fires = createRunnerFires(scene, segments, RUNNER_CONFIG.trackWidth / 2);
  const animatedScenery = segments.flatMap(segment =>
    segment.children.filter(child => child.userData.updateScenery).map(child => ({
      segment,
      update: child.userData.updateScenery
    }))
  );
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let sceneryTime = 0;
  segments.forEach(seg => {
    seg.visible = false;
    scene.add(seg);
  });

  return {
    setSnow,
    setNight: fires.setEnabled,
    updateFires: fires.update,
    setVisible(visible) {
      segments.forEach(segment => { segment.visible = visible; });
    },
    cullBehindFog(cameraZ, fogFar) {
      // Allow for tilted camera depth and scenery extending past a section's center.
      const cutoff = cameraZ - fogFar - 2 * RUNNER_CONFIG.segmentLength;
      for (const segment of segments) segment.visible = segment.position.z >= cutoff;
    },

    update(distance, dt) {
      segments.forEach(segment => {
        segment.position.z += distance;
        if (segment.position.z > RUNNER_CONFIG.segmentLength) {
          segment.position.z -= RUNNER_CONFIG.segmentLength * RUNNER_CONFIG.segmentCount;
        }
      });
      if (!reducedMotion?.matches) {
        sceneryTime += dt;
        for (const { segment, update } of animatedScenery) {
          if (segment.position.z > -100) update(sceneryTime);
        }
      }
    }
  };
}

