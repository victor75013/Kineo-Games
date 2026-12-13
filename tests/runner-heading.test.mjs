import test from 'node:test';
import assert from 'node:assert/strict';
import { createTrackElevation } from '../src/modes/runner/logic/TrackElevation.js';

test('Successive bends keep their bearing after the road straightens', t => {
  t.mock.method(Math, 'random', () => .5);
  const road = createTrackElevation(10, 140, [{ position: { z: -95 } }], {
    first: 0, interval: 190, amplitude: 11, variation: 0, turn: true
  });
  road.reset();
  assert.equal(road.heading(), 0);
  const bearings = [];
  for (let metre = 1; metre <= 1050; metre++) {
    const before = road.heading();
    road.update(1);
    assert.ok(Math.abs(road.heading() - before) < .02);
    if ([160, 300, 580, 1000].includes(metre)) bearings.push(road.heading());
  }
  assert.ok(bearings[0] > .2);
  assert.ok(Math.abs(bearings[0] - bearings[1]) < 1e-10);
  assert.ok(bearings[2] > bearings[1]);
  assert.ok(bearings[3] < bearings[2]);
  const entrance = road.heading();
  road.reset(true);
  assert.equal(road.heading(), entrance);
  road.reset();
  assert.equal(road.heading(), 0);
});
