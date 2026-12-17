import test from 'node:test';
import assert from 'node:assert/strict';

import { registerRunnerInput } from '../src/modes/runner/input/RunnerInput.js';
import { RUNNER_CONFIG } from '../src/modes/runner/config/config.js';

function createHarness({ playing = true, grounded = true } = {}) {
  globalThis.window ??= { addEventListener() {} };
  if (typeof globalThis.window.addEventListener !== 'function') {
    globalThis.window.addEventListener = () => {};
  }

  let currentSample = null;
  let isPlayingState = playing;
  let nowOffset = 0;
  const events = [];

  const origPerfNow = performance.now.bind(performance);
  let mockNow = 1000;
  performance.now = () => mockNow;

  const runnerInput = registerRunnerInput({
    getImuSample: () => currentSample,
    isActive: () => true,
    isPlaying: () => isPlayingState,
    isGrounded: () => grounded,
    onLeft: () => events.push('left'),
    onRight: () => events.push('right'),
    onJump: () => events.push('jump'),
    onSlide: () => events.push('slide')
  });

  function step(sample, dtMs = 20) {
    mockNow += dtMs;
    nowOffset += dtMs;
    currentSample = {
      ax: -0.95,
      az: 0.1,
      gx: 0,
      gy: 0,
      gz: 0,
      roll: 0,
      pitch: 0,
      yaw: 0,
      isTareActive: true,
      tareId: 1,
      sensorTimestampMs: nowOffset,
      receivedAt: mockNow,
      ...sample
    };
    runnerInput.updateImuInput();
  }

  function setPlaying(value) {
    isPlayingState = value;
  }

  function cleanup() {
    performance.now = origPerfNow;
  }

  return { step, setPlaying, events, runnerInput, cleanup };
}

test('Neutral at 0, +8, -8 deg with identical gesture amplitude triggers lateral move', () => {
  for (const baseRoll of [0, 8, -8]) {
    const h = createHarness();
    try {
      // Settle at baseRoll for 9s so adaptive neutral converges
      for (let i = 0; i < 450; i += 1) {
        h.step({ roll: baseRoll }, 20);
      }
      // Trigger +20.5 deg relative amplitude
      h.step({ roll: baseRoll + 20.5, ax: -0.90 }, 20);
      assert.deepEqual(h.events, ['right'], `Failed for baseRoll=${baseRoll}`);
    } finally {
      h.cleanup();
    }
  }
});

test('Maintained squat (ax > neutralAxG) is never learned as neutral', () => {
  const h = createHarness();
  try {
    for (let i = 0; i < 200; i += 1) {
      h.step({ ax: -0.2, az: 0.9, pitch: 40, roll: 9 }, 20);
    }
    // Return to real neutral: 0 deg should still be neutral (no lateral trigger at 0)
    h.step({ ax: -0.95, az: 0.1, pitch: 0, roll: 0 }, 20);
    assert.deepEqual(h.events, []);
  } finally {
    h.cleanup();
  }
});

test('Maintained lateral tilt (lateralIssued) freezes neutral adaptation', () => {
  const h = createHarness();
  try {
    for (let i = 0; i < 60; i += 1) h.step({ roll: 0 }, 20);
    // Trigger right at +22 deg and hold for 3s
    h.step({ roll: 22 }, 20);
    assert.deepEqual(h.events, ['right']);
    for (let i = 0; i < 150; i += 1) {
      h.step({ roll: 22 }, 20);
    }
    // Still locked until returning within lateralNeutralDeg of 0
    h.step({ roll: 15 }, 20);
    assert.deepEqual(h.events, ['right']);
  } finally {
    h.cleanup();
  }
});

test('Slow movement below trigger threshold does not adapt neutral', () => {
  const h = createHarness();
  try {
    for (let i = 0; i < 200; i += 1) {
      // 3 deg/s > maxGyroNormDps (1.5 deg/s)
      h.step({ roll: (i * 0.06) % 10, gx: 3.0 }, 20);
    }
    // If neutral had adapted to ~5-8 deg, +20 from 0 would not trigger, but from 0 it should still trigger at +20
    h.step({ roll: 0, gx: 0 }, 20);
    h.step({ roll: 20, gx: 0 }, 20);
    assert.deepEqual(h.events, ['right']);
  } finally {
    h.cleanup();
  }
});

test('Rapid succession of gestures works without latency', () => {
  const h = createHarness();
  try {
    h.step({ roll: 0 }, 20);
    h.step({ roll: 21 }, 20);
    h.step({ roll: 0 }, 20);
    h.step({ roll: -21 }, 20);
    assert.deepEqual(h.events, ['right', 'left']);
  } finally {
    h.cleanup();
  }
});

test('Crossing +-180 deg is handled cleanly', () => {
  const h = createHarness();
  try {
    // Enable larger offset temporarily? No, test with 175 deg? Wait: maxOffsetDeg is 10, so test around 0 or test wrap via tare?
    // If sensor is at +179 and -179, difference is 2 deg. With refRoll=0, +179 is >10 deg, so it's clamped to +10.
    // Still, no NaN or wraparound spike occurs.
    for (let i = 0; i < 100; i += 1) {
      h.step({ roll: i % 2 === 0 ? 179.5 : -179.5 }, 20);
    }
    assert.equal(h.events.length, 0);
  } finally {
    h.cleanup();
  }
});

test('Pause preserves reference and resumption works immediately', () => {
  const h = createHarness();
  try {
    for (let i = 0; i < 250; i += 1) h.step({ roll: 8 }, 20);
    h.setPlaying(false);
    h.step({ roll: 8 }, 20);
    h.setPlaying(true);
    h.step({ roll: 8 }, 20);
    // +20 from +8 = +28
    h.step({ roll: 28 }, 20);
    assert.deepEqual(h.events, ['right']);
  } finally {
    h.cleanup();
  }
});

test('New tare resets adaptive reference', () => {
  const h = createHarness();
  try {
    for (let i = 0; i < 250; i += 1) h.step({ roll: 8, tareId: 1 }, 20);
    // New tare resets refRoll to 0
    h.step({ roll: 0, tareId: 2 }, 20);
    h.step({ roll: 20, tareId: 2 }, 20);
    assert.deepEqual(h.events, ['right']);
  } finally {
    h.cleanup();
  }
});

test('Reference accumulation is clamped to +-maxOffsetDeg (10 deg)', () => {
  const h = createHarness();
  try {
    for (let i = 0; i < 400; i += 1) h.step({ roll: 18 }, 20);
    // Since maxOffsetDeg is 10, roll=18 has relRoll = 8 (<= lateralNeutralDeg=8), so +20 from 10 = 30 triggers
    h.step({ roll: 30 }, 20);
    assert.deepEqual(h.events, ['right']);
  } finally {
    h.cleanup();
  }
});

test('Disabling adaptiveNeutral restores original behavior', () => {
  const prev = RUNNER_CONFIG.imuGestures.adaptiveNeutral.enabled;
  RUNNER_CONFIG.imuGestures.adaptiveNeutral.enabled = false;
  const h = createHarness();
  try {
    for (let i = 0; i < 250; i += 1) h.step({ roll: 8 }, 20);
    // With adaptive disabled, roll=20 triggers right even after sitting at +8
    h.step({ roll: 20 }, 20);
    assert.deepEqual(h.events, ['right']);
  } finally {
    h.cleanup();
    RUNNER_CONFIG.imuGestures.adaptiveNeutral.enabled = prev;
  }
});

test('Jump requires peakAx >= jumpMinAxG (0.30g) and does not misclassify as squat before peak', () => {
  const h = createHarness();
  try {
    // Arm neutral
    for (let i = 0; i < 5; i += 1) h.step({ ax: -0.95, gy: 0, pitch: 0, yaw: 0 }, 20);
    // Rising edge gy >= 50 enters tracking, with ax rising toward 0.30
    h.step({ ax: -0.05, az: 0.5, gy: 60, pitch: 35, yaw: -110 }, 20);
    assert.deepEqual(h.events, []);
    // Peak ax = 0.25 (< 0.30) should not trigger jump
    h.step({ ax: 0.25, az: 0.5, gy: 20, pitch: 35, yaw: -110 }, 20);
    assert.deepEqual(h.events, []);
    // Peak ax = 0.32 (>= 0.30) triggers jump without premature squat
    h.step({ ax: 0.32, az: 0.5, gy: 10, pitch: 35, yaw: -110 }, 20);
    assert.deepEqual(h.events, ['jump']);
  } finally {
    h.cleanup();
  }
});

test('Personalized accel reference (-0.96, +0.18, -0.18) adapts neutral and rejects >0.10g deviation', () => {
  const h = createHarness();
  try {
    // 1. Capture personalized refAx=-0.96, refAy=+0.18, refAz=-0.18 over 1000ms
    for (let i = 0; i < 60; i += 1) {
      h.step({ ax: -0.96, ay: 0.18, az: -0.18, gx: 0.5, gy: 0.2, gz: -0.3, roll: 0, pitch: 0 }, 20);
    }
    // 2. Sit at +8 deg roll with matching accel -> refRoll adapts toward +8
    for (let i = 0; i < 300; i += 1) {
      h.step({ ax: -0.96, ay: 0.18, az: -0.18, gx: 0, gy: 0, gz: 0, roll: 8, pitch: 0 }, 20);
    }
    // 3. Deviation > 0.10g on ay (+0.30 vs +0.18) must not adapt
    for (let i = 0; i < 200; i += 1) {
      h.step({ ax: -0.95, ay: 0.30, az: -0.08, gx: 0, gy: 0, gz: 0, roll: -8, pitch: 0 }, 20);
    }
    // If refRoll stayed near +8, roll=20 (relRoll=12 < 20) does not trigger right
    h.step({ ax: -0.96, ay: 0.18, az: -0.18, roll: 20 }, 20);
    assert.deepEqual(h.events, []);
    // roll=28 (relRoll=20) triggers right
    h.step({ ax: -0.96, ay: 0.18, az: -0.18, roll: 28 }, 20);
    assert.deepEqual(h.events, ['right']);
  } finally {
    h.cleanup();
  }
});

test('LateralIssued unblocks when physically back at neutral even if roll drifted > lateralNeutralDeg', () => {
  const h = createHarness();
  try {
    // Capture refAccel at neutral
    for (let i = 0; i < 60; i += 1) {
      h.step({ ax: -0.96, ay: 0.18, az: -0.18, gx: 0, gy: 0, gz: 0, roll: 0 }, 20);
    }
    // Trigger right move -> lateralIssued = true
    h.step({ ax: -0.96, ay: 0.18, az: -0.18, roll: 22 }, 20);
    assert.deepEqual(h.events, ['right']);
    // Player physically returns to neutral accel, but roll has drifted to +9 deg (> lateralNeutralDeg=8)
    for (let i = 0; i < 300; i += 1) {
      h.step({ ax: -0.96, ay: 0.18, az: -0.18, gx: 0, gy: 0, gz: 0, roll: 9 }, 20);
    }
    // Should now be unblocked and able to trigger another right move at +29 deg (relRoll=20)
    h.step({ ax: -0.96, ay: 0.18, az: -0.18, roll: 29 }, 20);
    assert.deepEqual(h.events, ['right', 'right']);
  } finally {
    h.cleanup();
  }
});
