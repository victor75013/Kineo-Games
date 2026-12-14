import test from 'node:test';
import assert from 'node:assert/strict';
import { jumpBeat, riverFall, motionCell, slideBeat } from '../src/modes/runner/logic/RunnerMotion.js';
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

test('Two-foot jump plays all four original poses', () => {
  for (const fps of [20, 30, 60, 120]) {
    const beats = [];
    let speed = RUNNER_CONFIG.jumpVelocity;
    let height = 0;
    do {
      speed -= RUNNER_CONFIG.gravity / fps;
      height += speed / fps;
      if (height <= 0) break;
      const beat = jumpBeat(speed);
      if (beat !== beats.at(-1)) beats.push(beat);
    } while (height > 0);
    assert.deepEqual(beats, [0, 1, 2, 3]);
  }
});

test('River fall carries momentum through the surface and slows underwater', () => {
  const entry = Math.sqrt(1.04 / RUNNER_CONFIG.gravity);
  const fall = t => riverFall(t, 0, 1);
  assert.ok(Math.abs(fall(entry).y + .52) < 1e-8);
  assert.ok(fall(.72).y < -2.22);
  for (let i = 1; i <= 72; i++) {
    const prev = fall((i - 1) / 100);
    const next = fall(i / 100);
    assert.ok(next.y < prev.y && next.dz < prev.dz);
    assert.ok(Math.abs(next.lean - prev.lean) < .02);
  }
  assert.ok(fall(.6).y - fall(.7).y < fall(.2).y - fall(.3).y);
});
