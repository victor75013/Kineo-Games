import test from 'node:test';
import assert from 'node:assert/strict';
import { greetingPose, departurePose } from '../src/modes/runner/logic/RunnerGreeting.js';
import { TURN_SECONDS } from '../src/modes/runner/camera/camera.js';

test('Warm-up loops, stretches both shoulders and releases from every gesture', () => {
  const poses = new Set();
  for (let tick = 0; tick < 600; tick++) {
    const t = tick / 60;
    const pose = greetingPose(t);
    poses.add(pose.frame * pose.side);
    assert.deepEqual(departurePose(t, 0), pose);
    assert.deepEqual(departurePose(t, .22), { frame: 0, side: 1 });
  }
  assert.ok(poses.has(-7) && poses.has(7));
  assert.deepEqual(greetingPose(0), greetingPose(10));
});

test('Invitation, pivot and push-off stay in sequence at all supported frame rates', () => {
  for (const fps of [20, 30, 60, 120]) {
    const seen = [];
    for (let tick = 1; tick/fps < TURN_SECONDS; tick++) {
      const pose = departurePose(7, tick/fps);
      if (pose.frame >= 8 && seen.at(-1) !== pose.frame) seen.push(pose.frame);
    }
    assert.deepEqual(seen, [8, 9, 10, 9, 10, 8, 16, 13, 17, 18]);
  }
});
