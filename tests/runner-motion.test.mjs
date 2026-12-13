import test from 'node:test';
import assert from 'node:assert/strict';
import { motionCell, slideBeat } from '../src/modes/runner/logic/RunnerMotion.js';
import { RUNNER_CONFIG } from '../src/modes/runner/config/config.js';

test('Each outfit has separate registered stride and slide cycles', () => {
  for (let outfit = 0; outfit < 4; outfit++) {
    for (const sliding of [false, true]) {
      const poses = new Set();
      for (let beat = 0; beat < 8; beat++) {
        const { frame, mirror, x, y } = motionCell(outfit, beat, sliding);
        poses.add([frame, mirror].join());
        assert.equal(frame >= 8, sliding);
        assert.ok(x >= 150 && x <= 1254 - 150 && y >= 270 && y <= 1254);
      }
      assert.equal(poses.size, 8);
    }
  }
});

test('Slide enters, holds low and recovers in order at 20 to 120 fps', () => {
  for (const fps of [20, 30, 60, 120]) {
    const beats = new Set();
    for (let i=1; i < fps * RUNNER_CONFIG.slideTime; i++) {
      beats.add(slideBeat(i / fps / RUNNER_CONFIG.slideTime));
    }
    assert.deepEqual([...beats], [0,1,2,3,4,5,6,7]);
  }
});
