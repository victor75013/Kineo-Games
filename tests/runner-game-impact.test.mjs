import test from 'node:test';
import assert from 'node:assert/strict';
import { createRunnerGame } from '../src/modes/runner/logic/RunnerGame.js';

function playOneFrame({ platformImpact = null, penguinHit = false, kangarooHit = false }) {
  const impacts = [];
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
      x: 0, grounded: true, minY: 0, maxY: 1.8, halfW: 0.3, halfZ: 0.3
    }),
    update: () => platformImpact,
    showPlatformStumble() {},
    showKangarooStumble() {}
  };
  const track = {
    passage: () => null,
    updateWolf() {},
    blocksSpawnBetween: () => false,
    hasGradeOrBendBetween: () => false,
    update() {},
    reset() {},
    setVisible() {},
    changeRoute: () => false,
    isUnderwater: () => false,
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
    onStart() {}
  });
  game.start();
  game.update(1 / 60);
  return impacts;
}

test('Runner plays collision impact for animals and pontoon stumbles', () => {
  const originalDocument = globalThis.document;
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => null }
  });
  try {
    assert.deepEqual(playOneFrame({
      platformImpact: { direction: 1, returnLane: 1 }
    }), [{ type: 'platform' }]);
    assert.deepEqual(playOneFrame({ penguinHit: true }), [{ type: 'animal' }]);
    assert.deepEqual(playOneFrame({ kangarooHit: true }), [{ type: 'animal' }]);
  } finally {
    globalThis.document = originalDocument;
    if (originalLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', originalLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});
