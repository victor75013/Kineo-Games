import test from 'node:test';
import assert from 'node:assert/strict';
import { createRunnerGame } from '../src/modes/runner/logic/RunnerGame.js';

function simulateImpact({ platformImpact = null, penguinHit = false, kangarooHit = false, debris = [], jump = false,
  crashTime = 0, updateTrack = () => {} }) {
  const impacts = [];
  const defeats = [];
  const crashPoses = [];
  function point(x, y, z) {
    return {
      x, y, z,
      clone() { return point(this.x, this.y, this.z); },
      lerp(other, t) {
        this.x += (other.x - this.x) * t;
        this.y += (other.y - this.y) * t;
        this.z += (other.z - this.z) * t;
        return this;
      }
    };
  }
  globalThis.document = {
    hidden: false,
    hasFocus: () => true,
    getElementById: () => ({ style: {} })
  };
  const player = {
    object: { position: { x: 0, y: 0, z: 0, set(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
    } } },
    reset() {},
    setVisible() {},
    getCollisionBox: () => ({
      x: 0, grounded: !jump, minY: jump ? 1 : 0, maxY: jump ? 2.8 : 1.8, halfW: 0.3, halfZ: 0.3
    }),
    update: () => platformImpact,
    showPlatformStumble() {},
    showKangarooStumble() {},
    reaperHeadPosition: () => point(0, 1.6, 0),
    showReaperDefeat() {},
    showCrash(frame, direction, pose, lean) {
      crashPoses.push({ frame, pose, lean });
      return 0;
    }
  };
  const track = {
    passage: () => null,
    updateWolf() {},
    blocksSpawnBetween: () => false,
    hasGradeOrBendBetween: () => false,
    update: updateTrack,
    reset() {},
    setVisible() {},
    changeRoute: () => false,
    isUnderwater: () => false,
    isRuined: () => debris.length > 0,
    ruinedSectorAt: () => undefined,
    getSceneryObstacles: () => debris,
    heightAt: () => 0,
    offsetAt: () => 0,
    missedWaterJump: () => false,
    hitPenguins: () => penguinHit,
    splashThroughPuddle() {},
    hitKangaroo: () => kangarooHit
      ? { direction: 1, stopZ: -0.5, letPass() {} }
      : null
  };
  const platforms = {
    getGroundHeight: () => 0,
    getDeckCenter: () => undefined,
    blocksObstacleAt: () => false,
    keepFallBesideDeck: x => x,
    update() {},
    reset() {},
    setUnderwater() {}
  };
  const obstacles = {
    reset() {},
    setVisible() {},
    update() {},
    getActive: () => []
  };
  const coins = { reset() {}, update: () => 0 };
  const eagle = { reset() {}, update() {} };
  const hud = { showScore() {}, setVisible() {} };

  const game = createRunnerGame({
    track,
    player,
    obstacles,
    coins,
    platforms,
    eagle,
    hud,
    pauseScreen: { hide() {}, show() {} },
    onImpact: impact => impacts.push(impact),
    onGameOver: result => defeats.push(result),
    onStart() {}
  });
  game.start();
  game.update(1 / 60);
  if (crashTime) game.update(crashTime);
  return { impacts, defeats, crashPoses, playerZ: player.object.position.z };
}

test('A moving reaper stops the run on contact and ends it after the attack', () => {
  const originalDocument = globalThis.document;
  const position = { x: 0, y: 0, z: -1 };
  const danger = {
    type: 'reaper', hx: 0.39, hz: 0.32, minY: 0, maxY: 2.15,
    segment: { visible: true, position: { z: 0 } },
    reaper: {
      isReady: () => true,
      position: () => ({ ...position, lerp: target => target }),
      grab: target => target
    }
  };
  const crossing = {
    debris: [danger],
    updateTrack: () => { position.z = 1; }
  };
  try {
    const contact = simulateImpact({ ...crossing, crashTime: 0.4 });
    assert.deepEqual(contact.impacts, [{ type: 'reaper' }]);
    assert.equal(contact.defeats.length, 0);

    position.z = -1;
    const defeated = simulateImpact({ ...crossing, crashTime: 0.9 });
    assert.equal(defeated.defeats.length, 1);

    position.x = 2;
    position.z = -1;
    assert.deepEqual(simulateImpact(crossing).impacts, []);
  } finally {
    globalThis.document = originalDocument;
  }
});

test('Runner plays collision impacts for scenery, animals and pontoon stumbles', () => {
  const originalDocument = globalThis.document;
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => null }
  });
  try {
    assert.deepEqual(simulateImpact({
      platformImpact: { direction: 1, returnLane: 1 }
    }).impacts, [{ type: 'platform' }]);
    assert.deepEqual(simulateImpact({ penguinHit: true }).impacts, [{ type: 'animal' }]);
    assert.deepEqual(simulateImpact({ kangarooHit: true }).impacts, [{ type: 'animal' }]);

    const debris = [{
      type: 'low', minY: 0, maxY: 0.76, hx: 0.98, hz: 0.64,
      segment: { position: { z: -10 } },
      mesh: { position: { x: 0, y: 0, z: 0 } }
    }];
    assert.deepEqual(simulateImpact({ debris }).impacts, []);
    debris[0].segment.position.z = -0.5;
    const crash = simulateImpact({ debris, crashTime: 0.78 });
    assert.deepEqual(crash.impacts, [{ type: 'obstacle' }]);
    assert.ok(crash.playerZ < debris[0].segment.position.z - debris[0].hz - 0.4);
    assert.deepEqual(debris[0].mesh.position, { x: 0, y: 0, z: 0 });
    assert.deepEqual(simulateImpact({ debris, jump: true }).impacts, []);

    const wreck = { ...debris[0], type: 'block', maxY: 1.24, hz: 1.69 };
    const collision = simulateImpact({ debris: [wreck], crashTime: 0.78 });
    assert.deepEqual(collision.impacts, [{ type: 'obstacle' }]);
    assert.ok(collision.playerZ > wreck.segment.position.z + wreck.hz);
    assert.deepEqual(wreck.mesh.position, { x: 0, y: 0, z: 0 });

    const car = { ...wreck, type: 'car' };
    const recoil = simulateImpact({ debris: [car], crashTime: 0.48 });
    assert.deepEqual(recoil.impacts, [{ type: 'obstacle' }]);
    assert.equal(recoil.defeats.length, 0);
    assert.equal(recoil.crashPoses.at(-1).pose, 'high');
    assert.notEqual(recoil.crashPoses.at(-1).lean, 0);
    assert.ok(recoil.playerZ > car.segment.position.z + car.hz + 0.3);
    assert.equal(simulateImpact({ debris: [car], crashTime: 0.95 }).defeats.length, 1);
    assert.deepEqual(car.mesh.position, { x: 0, y: 0, z: 0 });
  } finally {
    globalThis.document = originalDocument;
    if (originalLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', originalLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});
