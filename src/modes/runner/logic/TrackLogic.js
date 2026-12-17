/* --------------------------------------------------
   Fichier : src/modes/runner/logic/TrackLogic.js
   Rôle    : Défilement infini de la piste de course
   Qui le modifie : Développeur Gameplay / Logique Runner
-------------------------------------------------- */

import { RUNNER_CONFIG, ruinedSector } from '../config/config.js';
import { createPassage } from '../entities/Passage.js';
import { LEVEL, RELEASE, blend, rampY } from './Passage.js';
import { createTrackSegments } from '../entities/TrackMesh.js';
import { createRunnerFires } from '../entities/RunnerFires.js';
import { createRuinedFires } from '../entities/RuinedFires.js';
import { createNightWolf } from '../entities/RunnerScenery.js';
import { crossingBlocked, wolfPass, wolfLeap } from './Wildlife.js';
import { createPuddleSplashes } from '../entities/PuddleSplashes.js';
import { createRainToads } from '../entities/RainToads.js';
import { createNightOwl } from '../entities/NightOwl.js';
import { createRunnerTunnel, prepareRunnerTunnel, createTunnelEntrance } from '../entities/RunnerTunnel.js';
import { createTrackElevation } from './TrackElevation.js';

function crossesDoor(z, laneX, distance, previousBox, playerBox) {
  if (distance <= 0 || z < 0 || z >= distance) return false;
  const crossing = 1 - z / distance;
  const x = previousBox.x + (playerBox.x - previousBox.x) * crossing;
  const y = previousBox.minY + (playerBox.minY - previousBox.minY) * crossing;
  return y <= RUNNER_CONFIG.tunnelEntranceHeight &&
    Math.abs(x - laneX) <= RUNNER_CONFIG.tunnelEntranceWidth / 2 - playerBox.halfW;
}

export function createTrackLogic(scene, onBeforeRouteChange) {
  const {
    segments, cullFoliage, setSnow, setRain, setRuined: setRuinedScenery, sceneryObstacles,
    waterGaps, waterGapHalfLength, bridgeHalfWidth, updateRiver, updateRuinedScenery
  } = createTrackSegments();
  const { segmentLength, segmentCount, lanes } = RUNNER_CONFIG;
  const noObstacles = Object.freeze([]);
  const gapSegments = new Set(waterGaps);
  const crossings = segments.filter(segment => segment.userData.kangaroo);
  const loopLength = segmentLength * segmentCount;
  const elevation = createTrackElevation(segmentLength, loopLength, waterGaps);
  const curvature = createTrackElevation(segmentLength, loopLength, waterGaps, {
    first: 70, interval: 190, amplitude: 11, variation: 4, turn: true
  });
  const fires = createRunnerFires(scene, segments, RUNNER_CONFIG.trackWidth / 2, waterGaps);
  let ruinedFires;
  let ruined = false;

  const wolf = createNightWolf();
  scene.add(wolf.group);
  let night = false;
  let snowy = false;
  let wolfTime = 0;
  const splashes = createPuddleSplashes(scene, elevation.heightAt, curvature.heightAt);
  const toads = createRainToads(segments, RUNNER_CONFIG.trackWidth / 2);
  const towerLanterns = segments.flatMap(segment => segment.userData.nightLantern ? [segment.userData.nightLantern] : []);
  // A culled watchtower must not change the light count of the whole scene.
  const towerLights = [];
  for (const segment of segments) {
    const light = segment.userData.nightLantern?.children.find(child => child.isPointLight);
    if (!light) continue;
    const standby = light.clone();
    standby.intensity = 0;
    standby.visible = false;
    towerLights.push({ segment, standby });
    scene.add(standby);
  }
  function syncTowerLights() {
    for (const { segment, standby } of towerLights) standby.visible = night && !segment.visible;
  }
  const owls = [];
  for (const [index, segment] of segments.entries()) {
    if (index % 7 !== 2 || gapSegments.has(segment)) continue;
    const owl = createNightOwl(index % 2 ? -1 : 1, RUNNER_CONFIG.trackWidth / 2);
    segment.add(owl);
    owls.push(owl);
  }

  const animatedScenery = segments.flatMap(segment =>
    segment.children.filter(child => child.userData.updateScenery).map(child => ({
      segment,
      child,
      update: child.userData.updateScenery
    }))
  );
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let sceneryTime = 0;
  let raining = false;
  let splashCooldown = 0;
  let tunnel;
  let preparation;
  let shaders;
  let exitPending = false;
  let underwater = false;
  segments.forEach(seg => {
    seg.visible = false;
    seg.matrixAutoUpdate = false;
    seg.updateMatrix();
    scene.add(seg);
  });

  function placeSegment(segment) {
    const nearY = elevation.heightAt(segment.position.z + segmentLength / 2);
    const farY = elevation.heightAt(segment.position.z - segmentLength / 2);
    const nearX = curvature.heightAt(segment.position.z + segmentLength / 2);
    const farX = curvature.heightAt(segment.position.z - segmentLength / 2);
    segment.position.x = (nearX + farX) / 2;
    segment.position.y = (nearY + farY) / 2;
    segment.updateMatrix();
    // Shear along Z so adjacent banks, tiles and terrain meet without shortening the track.
    segment.matrix.elements[9] = (nearY - farY) / segmentLength;
    segment.matrix.elements[8] = (nearX - farX) / segmentLength;
  }

  function chooseCrossing(gap) {
    const { bridge, tunnelEntrance } = gap.userData;
    if (ruined) {
      bridge.visible = false;
      if (tunnelEntrance) tunnelEntrance.visible = false;
      return;
    }
    if (Math.random() < RUNNER_CONFIG.tunnelChance) {
      if (!tunnel) preparation ??= prepareRunnerTunnel(scene);
      const entrance = tunnelEntrance ?? createTunnelEntrance(waterGapHalfLength);
      if (!tunnelEntrance) {
        gap.userData.tunnelEntrance = entrance;
        gap.add(entrance);
      }
      entrance.userData.setSnow(snowy);
      entrance.position.x = Math.random() < 0.5 ? lanes[0] : lanes[lanes.length - 1];
      entrance.visible = true;
      bridge.position.x = lanes[1];
      bridge.visible = true;
      return;
    }
    if (tunnelEntrance) tunnelEntrance.visible = false;
    const lane = Math.floor(Math.random() * (lanes.length + 1));
    bridge.visible = lane < lanes.length;
    if (bridge.visible) bridge.position.x = lanes[lane];
  }

  let passage = null;
  let gallery;
  let passageWeather = 'normal';
  let approach = 0;
  // Finish the current piece before yielding, even on a slow device.
  function buildTunnel() {
    const deadline = performance.now() + 1.5;
    do {
      const step = preparation.next();
      if (step.done) {
        tunnel = step.value;
        preparation = null;
        return;
      }
    } while (performance.now() < deadline);
  }

  function prepareCrossing(prepareMaterials) {
    if (exitPending) {
      gallery.prepareExit(passageWeather);
      exitPending = false;
      return;
    }
    if ((!preparation && !shaders) || ruined || underwater) return;
    if (!waterGaps.some(gap => gap.userData.tunnelEntrance?.visible)) return;
    if (!gallery && !reducedMotion?.matches) {
      gallery = createPassage(scene);
      return;
    }
    if (preparation) {
      buildTunnel();
      if (tunnel) shaders = prepareMaterials(tunnel.group, gallery?.entrance);
    } else if (shaders.next().done) {
      shaders = null;
    }
  }

  function showDestination(visible) {
    if (underwater) tunnel.setVisible(visible);
    else for (const segment of segments) segment.visible = visible;
    syncTowerLights();
  }

  function beginPassage(x,overshoot) {
    if (reducedMotion?.matches) return;
    gallery ??= createPassage(scene);
    passage = { x, s:overshoot, entering:underwater, approach, weather:passageWeather };
    showDestination(false);
    gallery.show(passage);
    exitPending = underwater;
  }

  function resetSurface(continueHeading = false) {
    wolfTime = 0;
    wolf.group.visible = false;
    elevation.reset();
    curvature.reset(continueHeading);
    segments.forEach((segment, index) => {
      segment.position.z = segmentLength * (1 - index);
      placeSegment(segment);
      segment.userData.penguins?.userData.resetPenguins();
      segment.userData.kangaroo?.reset();
    });
    waterGaps.forEach(chooseCrossing);
    if (raining) toads.update(reducedMotion?.matches);

    splashCooldown = 0;
    splashes.reset();
  }

  function setVisible(visible) {
    cullFoliage();
    if (!visible) wolf.group.visible = false;
    for (const segment of segments) segment.visible = visible && !underwater;
    syncTowerLights();
    tunnel?.setVisible(visible && underwater);
    ruinedFires?.setEnabled(visible && ruined && !underwater);
  }

  return {
    prepareCrossing,
    setPassageWeather(weather) {
      passageWeather = weather;
    },
    // In the snow the tunnel entrance becomes an igloo.
    setSnow(enabled) {
      snowy = enabled;
      setSnow(enabled);
      waterGaps.forEach(gap => gap.userData.tunnelEntrance?.userData.setSnow(enabled));
    },
    setRuined(enabled) {
      ruined = enabled;
      setRuinedScenery(enabled);
      if (enabled) ruinedFires ??= createRuinedFires(scene, segments);
      else ruinedFires?.setEnabled(false);
    },
    isRuined: () => ruined,
    ruinedSectorAt(z) {
      if (!ruined) return undefined;
      const section = Math.round((segments[0].position.z - z) / segmentLength);
      return ruinedSector((section % segmentCount + segmentCount) % segmentCount);
    },
    isUnderwater: () => underwater,
    getSceneryObstacles: () => ruined && !underwater ? sceneryObstacles : noObstacles,
    heightAt: z => passage && passage.s<LEVEL ? rampY(passage.s-z,passage.entering) :
      underwater ? 0 : elevation.heightAt(z),
    passage: () => passage,
    approach: () => approach,
    advancePassage(dz) {
      const wasHidden = passage.s < LEVEL;
      passage.s += dz;
      if (wasHidden && passage.s >= LEVEL) showDestination(true);
      if (passage.s >= RELEASE) {
        gallery.hide();
        passage = null;
        approach = 0;
      } else gallery.show(passage);
    },
    heading: curvature.heading,
    offsetAt: z => underwater ? 0 : curvature.heightAt(z),
    hasGradeOrBendBetween: (minZ, maxZ) => !underwater &&
      (elevation.overlaps(minZ, maxZ) || curvature.overlaps(minZ, maxZ)),
    changeRoute(distance, previousBox, playerBox) {
      if (ruined || passage) return false;
      const doors = underwater ? tunnel.exits : waterGaps;
      let target = 0;
      if (!reducedMotion?.matches && playerBox.grounded) for (const item of doors) {
        const door = underwater ? item : item.userData.tunnelEntrance;
        if (!door?.visible) continue;
        const z = door.position.z + (underwater ? 0 : door.parent.position.z);
        if (z <= distance && z > -14) target = Math.max(target,
          blend(-14,-1,z)*(1-blend(.28,1.42,Math.abs(playerBox.x-door.position.x))));
      }
      approach += (target-approach)*(1-Math.exp(-distance*.85));
      if (underwater) {
        const tookExit = tunnel.exits.find(door => door.visible &&
          crossesDoor(door.position.z, door.position.x, distance, previousBox, playerBox));
        if (!tookExit) return false;
        onBeforeRouteChange();
        underwater = false;
        resetSurface(true);
        setVisible(true);
        beginPassage(tookExit.position.x, tookExit.position.z);
        return true;
      }
      for (const gap of waterGaps) {
        const entrance = gap.userData.tunnelEntrance;
        if (!entrance?.visible) continue;
        const z = gap.position.z + entrance.position.z;
        if (!crossesDoor(z, entrance.position.x, distance, previousBox, playerBox)) continue;
        onBeforeRouteChange();
        wolf.group.visible = false;
        underwater = true;
        // An immediate crossing must never reveal an unfinished section.
        tunnel ??= createRunnerTunnel(scene, preparation);
        preparation = null;
        shaders = null;
        tunnel.start();
        setVisible(true);
        beginPassage(entrance.position.x, z);
        return true;
      }
      return false;
    },
    setRain(enabled) {
      raining = enabled;
      setRain(enabled);
      toads.setVisible(enabled);
      if (enabled) toads.update(reducedMotion?.matches);
      if (!enabled) splashes.reset();
    },
    setSunny(enabled) {
      for (const segment of crossings) {
        const kangaroo = segment.userData.kangaroo;
        kangaroo.setEnabled(enabled);
        kangaroo.reset();
      }
    },
    reset() {
      cullFoliage();
      exitPending = false;
      gallery?.hide();
      passage = null;
      approach = 0;
      underwater = false;
      tunnel?.setVisible(false);
      resetSurface();
    },
    splashThroughPuddle(playerBox, previousBox, distance) {
      if (!raining || splashCooldown > 0 || !playerBox.grounded || playerBox.minY > 0.045) return;
      for (const segment of segments) {
        if (Math.abs(segment.position.z) > segmentLength / 2 + distance + 1) continue;
        for (const puddle of segment.userData.trackPuddles) {
          const z = segment.position.z + puddle.z;
          if (z < -1 || z > distance + 1) continue;
          const cos = Math.cos(puddle.yaw);
          const sin = Math.sin(puddle.yaw);
          const startX = previousBox.x - puddle.x;
          const startZ = distance - z;
          const deltaX = playerBox.x - previousBox.x;
          const x = (startX * cos - startZ * sin) / puddle.width;
          const y = (startX * sin + startZ * cos) / puddle.depth;
          const dx = (deltaX * cos + distance * sin) / puddle.width;
          const dy = (deltaX * sin - distance * cos) / puddle.depth;
          const lengthSquared = dx * dx + dy * dy;
          if (!lengthSquared) continue;
          const contact = Math.max(0, Math.min(1, -(x * dx + y * dy) / lengthSquared));
          if ((x + contact * dx) ** 2 + (y + contact * dy) ** 2 > 0.84 ** 2) continue;
          if (!previousBox.grounded && contact < 0.85) continue;

          splashes.spawn(previousBox.x + contact * deltaX, puddle.y, (1 - contact) * distance, reducedMotion?.matches);
          splashCooldown = 0.14;
          return;
        }
      }
    },
    hitPenguins(playerBox, previousBox, distance) {
      let hit = false;
      for (const segment of segments) {
        const animals = segment.userData.penguins;
        if (!animals?.parent.visible || Math.abs(segment.position.z) > distance + segmentLength / 2) continue;
        hit = animals.userData.hitPenguins(playerBox, previousBox, segment.position.z,
          distance, sceneryTime, reducedMotion?.matches) || hit;
      }
      return hit;
    },
    hitKangaroo(playerBox, previousBox, distance) {
      for (const segment of crossings) {
        if (Math.abs(segment.position.z) > distance + 3) continue;
        const kangaroo = segment.userData.kangaroo;
        const impact = kangaroo.hit(playerBox, previousBox, segment.position.z, distance);
        if (impact) {
          return {
            ...impact,
            letPass(dt) {
              sceneryTime += dt;
              kangaroo.movePastPlayer(dt, sceneryTime, segment.position.z, reducedMotion?.matches);
            }
          };
        }
      }
      return null;
    },
    blocksSpawnBetween(minZ, maxZ) {
      if (underwater) {
        return tunnel.exits.some(door => door.visible &&
          minZ < door.position.z + 3 && maxZ > door.position.z - 3);
      }
      if (!ruined && crossingBlocked(crossings, loopLength, minZ, maxZ)) return true;
      const center = (minZ + maxZ) / 2;
      const reach = (maxZ - minZ) / 2;
      function overlaps(z, halfDepth) {
        const offset = z - center;
        return Math.abs(offset - Math.round(offset / loopLength) * loopLength) < reach + halfDepth;
      }
      return ruined
        ? sceneryObstacles.some(({ reaper, segment, mesh, hz }) => !reaper && overlaps(segment.position.z + mesh.position.z, hz + 2))
        : waterGaps.some(gap => overlaps(gap.position.z, waterGapHalfLength));
    },
    missedWaterJump(distance, previousBox, playerBox) {
      if (ruined || underwater || distance <= 0) return false;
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
    setNight(enabled) {
      fires.setEnabled(enabled);
      for (const lantern of towerLanterns) lantern.visible = enabled;
      for (const owl of owls) owl.visible = enabled;
      night = enabled;
      syncTowerLights();
      if (!night) wolf.group.visible = false;
    },
    updateWolf(dt, obstacles, platforms) {
      if (!night || underwater) return;
      wolfTime += dt;
      const pass = wolfPass(wolfTime);
      wolf.group.visible = Boolean(pass);
      if (!pass) return;
      const { side, z } = pass;
      // Run between the outer lane and the stone piers, inside the verge.
      const x = side * (RUNNER_CONFIG.trackWidth/2 - .64);
      let leap = 0;
      for (const gap of waterGaps) {
        const entrance = gap.userData.tunnelEntrance;
        const portal = entrance?.visible && side*entrance.position.x > 0;
        leap = Math.max(leap, wolfLeap(z-gap.position.z, portal ? 3.85 : 1.1, portal ? 7 : 4.7));
      }
      for (const obstacle of obstacles) {
        const pos = obstacle.mesh.position;
        if (Math.abs(pos.x-x) > obstacle.hx+.38) continue;
        leap = Math.max(leap, wolfLeap(z-pos.z, obstacle.maxY+.61, 4.8+obstacle.hz));
      }
      const floor = elevation.heightAt(z) + platforms.getGroundHeight(z,x);
      wolf.group.position.set(x+curvature.heightAt(z), floor+leap, z);
      const ahead = curvature.heightAt(z-1), behind = curvature.heightAt(z+1);
      wolf.group.rotation.y = Math.atan2(behind-ahead,2);
      wolf.animate(wolfTime, leap, reducedMotion?.matches);
    },
    updateFires(dt, cameraZ) {
      fires.update(dt, cameraZ);
      ruinedFires?.update(reducedMotion?.matches ? 0 : dt, cameraZ);
    },
    ruinedFireProximity(point) {
      return ruinedFires?.proximity(point) ?? 0;
    },
    setVisible,
    cullBehindFog(cameraZ, fogFar, camera, sun) {
      if (underwater || (passage && passage.s<LEVEL)) return;
      // Allow for tilted camera depth and scenery extending past a section's center.
      const cutoff = cameraZ - fogFar - 2 * RUNNER_CONFIG.segmentLength;
      for (const segment of segments) segment.visible = segment.position.z >= cutoff;
      cullFoliage(camera, sun);
      syncTowerLights();
    },

    update(distance, dt) {
      const reduced = Boolean(reducedMotion?.matches);
      if (underwater) {
        tunnel.update(distance, dt, reduced);
        return;
      }
      elevation.update(distance);
      curvature.update(distance);
      if (raining) {
        splashCooldown = Math.max(0, splashCooldown - dt);
        splashes.update(distance, dt);
      }
      for (let i = 0; i < segments.length; i++) {
        const segment = segments[i];
        segment.position.z += distance;
        if (segment.position.z > RUNNER_CONFIG.segmentLength) {
          segment.position.z -= loopLength;
          if (gapSegments.has(segment)) chooseCrossing(segment);
          segment.userData.penguins?.userData.resetPenguins();
          segment.userData.kangaroo?.reset();
        }
        placeSegment(segment);
      }
      if (!reduced) {
        sceneryTime += dt;
        updateRiver(sceneryTime);
        updateRuinedScenery(sceneryTime);
        for (let i = 0; i < animatedScenery.length; i++) {
          const { segment, child, update } = animatedScenery[i];
          if (child.visible && segment.position.z > -100) update(sceneryTime);
        }
      }
      if (raining) toads.update(reduced);
      for (let i = 0; i < crossings.length; i++) {
        const segment = crossings[i];
        segment.userData.kangaroo.update(sceneryTime, segment.position.z, reduced);
      }
    }
  };
}

