/* --------------------------------------------------
   Fichier : src/modes/runner/logic/TrackLogic.js
   Rôle    : Défilement infini de la piste de course
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

import { RUNNER_CONFIG } from '../config/config.js';
import { createTrackSegments } from '../entities/TrackMesh.js';
import { createRunnerFires } from '../entities/RunnerFires.js';

export function createTrackLogic(scene) {
  const { segments, setSnow, waterGaps, waterGapHalfLength, bridgeHalfWidth, updateRiver } = createTrackSegments();
  const { segmentLength, segmentCount, lanes } = RUNNER_CONFIG;
  const gapSegments = new Set(waterGaps);
  const loopLength = segmentLength * segmentCount;
  const fires = createRunnerFires(scene, segments, RUNNER_CONFIG.trackWidth / 2, waterGaps);
  const animatedScenery = segments.flatMap(segment =>
    segment.children.filter(child => child.userData.updateScenery).map(child => ({
      segment,
      child,
      update: child.userData.updateScenery
    }))
  );
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let sceneryTime = 0;
  segments.forEach(seg => {
    seg.visible = false;
    scene.add(seg);
  });

  function chooseBridge(gap) {
    const bridge = gap.userData.bridge;
    const lane = Math.floor(Math.random() * (lanes.length + 1));
    bridge.visible = lane < lanes.length;
    if (bridge.visible) bridge.position.x = lanes[lane];
  }

  return {
    setSnow,
    reset() {
      segments.forEach((segment, index) => {
        segment.position.z = segmentLength * (1 - index);
        segment.userData.penguins?.userData.resetPenguins();
      });
      waterGaps.forEach(chooseBridge);
    },
    hitPenguins(playerBox, previousBox, distance) {
      for (const segment of segments) {
        const animals = segment.userData.penguins;
        if (!animals?.parent.visible || Math.abs(segment.position.z) > distance + segmentLength / 2) continue;
        animals.userData.hitPenguins(playerBox, previousBox, segment.position.z, distance, sceneryTime, reducedMotion?.matches);
      }
    },
    hasWaterBetween(minZ, maxZ) {
      const center = (minZ + maxZ) / 2;
      const reach = (maxZ - minZ) / 2 + waterGapHalfLength;
      return waterGaps.some(gap => {
        const offset = gap.position.z - center;
        return Math.abs(offset - Math.round(offset / loopLength) * loopLength) < reach;
      });
    },
    missedWaterJump(distance, previousBox, playerBox) {
      if (distance <= 0) return false;
      const clearance = 0.035;
      const heightChange = playerBox.minY - previousBox.minY;
      const xChange = playerBox.x - previousBox.x;
      return waterGaps.some(gap => {
        let entry = Math.max(0, (distance - gap.position.z - waterGapHalfLength) / distance);
        let exit = Math.min(1, (distance - gap.position.z + waterGapHalfLength) / distance);
        if (entry >= exit) return false;
        if (heightChange === 0 && previousBox.minY > clearance) return false;
        if (heightChange > 0) exit = Math.min(exit, (clearance - previousBox.minY) / heightChange);
        if (heightChange < 0) entry = Math.max(entry, (clearance - previousBox.minY) / heightChange);
        if (entry >= exit) return false;

        const bridge = gap.userData.bridge;
        if (!bridge.visible) return true;
        const offset = previousBox.x - bridge.position.x;
        return Math.max(Math.abs(offset + xChange * entry), Math.abs(offset + xChange * exit)) > bridgeHalfWidth;
      });
    },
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
          segment.position.z -= loopLength;
          if (gapSegments.has(segment)) chooseBridge(segment);
          segment.userData.penguins?.userData.resetPenguins();
        }
      });
      if (!reducedMotion?.matches) {
        sceneryTime += dt;
        updateRiver(sceneryTime);
        for (const { segment, child, update } of animatedScenery) {
          if (child.visible && segment.position.z > -100) update(sceneryTime);
        }
      }
    }
  };
}

