import test from 'node:test';
import assert from 'node:assert/strict';
import { updateRunnerCamera, updateRunnerAppearanceCamera } from '../src/modes/runner/camera/camera.js';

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
    updateRunnerCamera(view, 0, () => 0, () => 0);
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
