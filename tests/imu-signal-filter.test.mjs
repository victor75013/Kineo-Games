import test from 'node:test';
import assert from 'node:assert/strict';

import { createImuSignalFilter } from '../src/features/imu/lib/imuSignalFilter.js';
import { parseImuMeasurement } from '../src/features/imu/lib/parseImuMeasurement.js';
import { IMU_CONFIG } from '../src/features/imu/config/imuConfig.js';

function makeInt16x6TsPacket({ ax = 0, ay = 0, az = 1, gx = 0, gy = 0, gz = 0, tsMs = 100 }) {
  const buffer = new ArrayBuffer(16);
  const view = new DataView(buffer);
  view.setInt16(0, Math.round(ax * IMU_CONFIG.accelInt16Scale), true);
  view.setInt16(2, Math.round(ay * IMU_CONFIG.accelInt16Scale), true);
  view.setInt16(4, Math.round(az * IMU_CONFIG.accelInt16Scale), true);
  view.setInt16(6, Math.round(gx * IMU_CONFIG.gyroInt16Scale), true);
  view.setInt16(8, Math.round(gy * IMU_CONFIG.gyroInt16Scale), true);
  view.setInt16(10, Math.round(gz * IMU_CONFIG.gyroInt16Scale), true);
  view.setUint32(12, tsMs >>> 0, true);
  return { bytes: new Uint8Array(buffer), timestamp: Date.now() };
}

test('Gyroscope present with zero measurements (16-byte int16x6-ts) does not fall back to accel-only', () => {
  const filter = createImuSignalFilter();
  let last = null;
  for (let i = 0; i < 10; i += 1) {
    last = filter.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0, tsMs: 100 + i * 10 }));
  }
  assert.ok(last);
  assert.ok(last.format === 'int16x6-ts' || last.format === 'int16x6');
  assert.equal(last.isStationary, true);
  assert.ok(Math.abs(last.roll) < 0.5);
  assert.ok(Math.abs(last.pitch) < 0.5);
  assert.ok(Math.abs(last.yaw) < 0.5);
});

test('Stationary sensor before and after tare resets deadband angles to zero', () => {
  const filter = createImuSignalFilter();
  // Tilted stationary sensor
  for (let i = 0; i < 40; i += 1) {
    filter.process(makeInt16x6TsPacket({ ax: 0.25, ay: -0.15, az: 0.95, gx: 0, gy: 0, gz: 0, tsMs: 100 + i * 10 }));
  }
  filter.tare();
  const afterTare = filter.process(makeInt16x6TsPacket({ ax: 0.25, ay: -0.15, az: 0.95, gx: 0, gy: 0, gz: 0, tsMs: 600 }));
  assert.ok(afterTare);
  assert.ok(Math.abs(afterTare.roll) < 0.1, `Expected roll ~0 after tare, got ${afterTare.roll}`);
  assert.ok(Math.abs(afterTare.pitch) < 0.1, `Expected pitch ~0 after tare, got ${afterTare.pitch}`);
  assert.ok(Math.abs(afterTare.yaw) < 0.1, `Expected yaw ~0 after tare, got ${afterTare.yaw}`);
});

test('Magnetometer arriving before and after tare preserves user zero reference', () => {
  // Case 1: Mag arrives before tare
  const f1 = createImuSignalFilter();
  f1.setMagnetometerMeasurement({ mx: 25, my: 5, mz: -35, sensorTimestampMs: 100 });
  for (let i = 0; i < 20; i += 1) {
    f1.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0, tsMs: 100 + i * 10 }));
  }
  f1.tare();
  const out1 = f1.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0, tsMs: 310 }));
  assert.ok(Math.abs(out1.yaw) < 0.2);

  // Case 2: Tare happens before mag arrives
  const f2 = createImuSignalFilter();
  for (let i = 0; i < 20; i += 1) {
    f2.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0, tsMs: 100 + i * 10 }));
  }
  f2.tare();
  f2.setMagnetometerMeasurement({ mx: 25, my: 5, mz: -35, sensorTimestampMs: 310 });
  const out2 = f2.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0, tsMs: 310 }));
  assert.ok(Math.abs(out2.roll) < 0.5, `Expected roll ~0 when mag arrives after tare, got ${out2.roll}`);
  assert.ok(Math.abs(out2.pitch) < 0.5, `Expected pitch ~0 when mag arrives after tare, got ${out2.pitch}`);
  assert.ok(Math.abs(out2.yaw) < 0.5, `Expected yaw ~0 when mag arrives after tare, got ${out2.yaw}`);
});

test('Temporary magnetometer loss and recovery keeps orientation stable', () => {
  const filter = createImuSignalFilter();
  let ts = 100;
  filter.setMagnetometerMeasurement({ mx: 25, my: 0, mz: -35, sensorTimestampMs: ts });
  for (let i = 0; i < 15; i += 1) {
    ts += 10;
    filter.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0, tsMs: ts }));
  }
  filter.tare();

  // Loss of magnetometer for 300ms
  for (let i = 0; i < 30; i += 1) {
    ts += 10;
    filter.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0, tsMs: ts }));
  }

  // Recovery
  filter.setMagnetometerMeasurement({ mx: 25, my: 0, mz: -35, sensorTimestampMs: ts + 10 });
  const recovered = filter.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0, tsMs: ts + 10 }));
  assert.ok(Math.abs(recovered.roll) < 0.5);
  assert.ok(Math.abs(recovered.pitch) < 0.5);
  assert.ok(Math.abs(recovered.yaw) < 0.5);
});

test('Rotation followed by return to initial orientation returns near zero', () => {
  const filter = createImuSignalFilter();
  let ts = 100;
  for (let i = 0; i < 25; i += 1) {
    ts += 10;
    filter.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0, tsMs: ts }));
  }
  filter.tare();

  // Rotate +45 deg/s around Z for 0.5s, then -45 deg/s for 0.5s
  for (let i = 0; i < 50; i += 1) {
    ts += 10;
    filter.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 45, tsMs: ts }));
  }
  for (let i = 0; i < 50; i += 1) {
    ts += 10;
    filter.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: -45, tsMs: ts }));
  }
  let settled = null;
  for (let i = 0; i < 30; i += 1) {
    ts += 10;
    settled = filter.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0, tsMs: ts }));
  }
  assert.ok(Math.abs(settled.yaw) < 2.0, `Expected yaw near 0 after return, got ${settled.yaw}`);
});

test('Repeated tares remain consistent', () => {
  const filter = createImuSignalFilter();
  let ts = 100;
  for (let round = 0; round < 3; round += 1) {
    for (let i = 0; i < 10; i += 1) {
      ts += 10;
      filter.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 20, tsMs: ts }));
    }
    filter.tare();
    ts += 10;
    const out = filter.process(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 0, gy: 0, gz: 0, tsMs: ts }));
    assert.ok(Math.abs(out.roll) < 1.0);
    assert.ok(Math.abs(out.pitch) < 1.0);
    assert.ok(Math.abs(out.yaw) < 1.0);
  }
});

test('No regression on existing packet formats', () => {
  const p16 = parseImuMeasurement(makeInt16x6TsPacket({ ax: 0, ay: 0, az: 1, gx: 10, gy: -5, gz: 2, tsMs: 1234 }));
  assert.ok(p16.format === 'int16x6-ts' || p16.format === 'int16x6');

  const f32 = new DataView(new ArrayBuffer(24));
  f32.setFloat32(0, 0, true);
  f32.setFloat32(4, 0, true);
  f32.setFloat32(8, 1, true);
  f32.setFloat32(12, 1, true);
  f32.setFloat32(16, 2, true);
  f32.setFloat32(20, 3, true);
  const p24 = parseImuMeasurement({ bytes: new Uint8Array(f32.buffer), timestamp: Date.now() });
  assert.equal(p24.format, 'float32x6');

  const ascii = parseImuMeasurement({ bytes: new TextEncoder().encode('0.0,0.0,1.0,0.0,0.0,0.0'), timestamp: Date.now() });
  assert.equal(ascii.format, 'ascii-6axis');
});
