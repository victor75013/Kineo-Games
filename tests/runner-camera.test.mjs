import test from 'node:test';
import assert from 'node:assert/strict';
import { launchDistance } from '../src/modes/runner/logic/RunnerGame.js';
import { RUNNER_CONFIG } from '../src/modes/runner/config/config.js';
import { TURN_SECONDS, updateRunnerCamera, updateRunnerAppearanceCamera } from '../src/modes/runner/camera/camera.js';

function camera(aspect) {
  return {
    aspect, fov: 70, filmOffset: 0,
    getFilmWidth: () => 35 * Math.min(aspect, 1),
    updateProjectionMatrix() {},
    position: { x: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } },
    lookAt(x, y, z) {
      this.yaw = Math.atan2(x - this.position.x, this.position.z - z);
      this.pitch = Math.atan2(y - this.position.y, Math.hypot(x - this.position.x, z - this.position.z));
    }
  };
}

for (const aspect of [9/16, 16/9]) {
  test('Camera joins the first running frame without a cut at aspect ' + aspect, () => {
    const view = camera(aspect);
    updateRunnerAppearanceCamera(view, 1);
    const before = [view.position.x, view.position.y, view.position.z, view.pitch, view.yaw];
    updateRunnerCamera(view, 0, () => 0, () => 0, 1/60, 0);
    const after = [view.position.x, view.position.y, view.position.z, view.pitch, view.yaw];
    after.forEach((value,i) => assert.ok(Math.abs(value - before[i]) < 1e-10));
  });
}

test('Lane following is independent of the frame rate', () => {
  function sample(fps) {
    const view = camera(1.6);
    for (let i=0; i<fps/2; i++) updateRunnerCamera(view, 2, () => 0, () => 0, 1/fps);
    return view.position.x;
  }
  assert.ok(Math.abs(sample(30) - sample(120)) < 1e-10);
});

test('Full HD and ultrawide keep the same framing at equal height', () => {
  const offsets = [1920, 2560].map(width => {
    const view = camera(width/1080);
    updateRunnerAppearanceCamera(view);
    assert.equal(view.yaw, 0);
    const offset = view.filmOffset;
    updateRunnerAppearanceCamera(view, 1);
    assert.equal(view.filmOffset, 0);
    return offset;
  });
  assert.ok(offsets[0] > 0);
  assert.equal(offsets[0], offsets[1]);
});

test('Pullback crosses the first step at continuous velocity and settles after the dive', () => {
  const view = camera(16/9);
  function sample(t) {
    if (t < 0) updateRunnerAppearanceCamera(view, 1 + t / TURN_SECONDS);
    else updateRunnerCamera(view, 0, () => 0, () => 0, 1/60, t);
    return [view.position.z, view.position.y, view.pitch];
  }
  const dt = .0001;
  const before = sample(-dt), first = sample(0), after = sample(dt);
  assert.ok(after[0] > first[0]);
  first.forEach((value,i) => {
    const change = (after[i] - value) / dt - (value - before[i]) / dt;
    assert.ok(Math.abs(change) < .003);
  });
  const peak = sample(.46), dive = sample(1.56), settled = sample(2.5);
  assert.ok(peak[0] > first[0] && dive[0] < settled[0] && dive[1] < settled[1]);
  assert.deepEqual(settled, sample(5));
});

test('World speed ramps up without frame-rate dependent travel', () => {
  for (const fps of [30, 60, 120]) {
    let distance = 0, previousSpeed = 0;
    for (let frame=1; frame<=3*fps; frame++) {
      const dz = launchDistance(frame/fps) - launchDistance((frame-1)/fps);
      const speed = dz * fps;
      if (frame === 1) assert.ok(speed < .1);
      assert.ok(speed >= previousSpeed - 1e-9);
      distance += dz;
      previousSpeed = speed;
    }
    assert.ok(Math.abs(previousSpeed - RUNNER_CONFIG.speedStart) < 1e-9);
    assert.ok(Math.abs(distance - (3 - 1.35/2)*RUNNER_CONFIG.speedStart) < 1e-9);
  }
});

test('Idle travelling carries through launch from any part of the orbit', () => {
  for (const aspect of [9/16, 16/9]) {
    const view = camera(aspect);
    for (const seconds of [0, 3, 7, 11]) {
      updateRunnerAppearanceCamera(view, 0, 1, seconds);
      const {x,y,z} = view.position;
      updateRunnerAppearanceCamera(view, .001, 1, seconds + .001 * TURN_SECONDS);
      assert.ok(Math.hypot(view.position.x-x, view.position.y-y, view.position.z-z) < .001);
      updateRunnerAppearanceCamera(view, 1, 1, seconds + TURN_SECONDS);
      assert.ok(Math.abs(view.position.x) < 1e-8);
      assert.equal(view.filmOffset, 0);
    }
  }
});
