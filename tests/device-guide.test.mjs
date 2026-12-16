import test from 'node:test';
import assert from 'node:assert/strict';
import { createHold } from '../src/ui/screens/DeviceGuide.js';
import { createImuSignalFilter } from '../src/features/imu/lib/imuSignalFilter.js';

test('Three full seconds of stillness after motion, tilt or signal loss', () => {
  const filter = createImuSignalFilter();
  let phase, progress, passes = 0;
  const hold = createHold({
    saveCalibration: filter.saveCalibration,
    tareSample() { passes++; filter.tare(); }
  }, (state, elapsed) => { phase = state; progress = elapsed; });
  let time = 0;
  function feed(duration, overrides = {}) {
    for (let i = 0; i < duration; i += 20) {
      const reading = filter.process({
        rawAx: -1, ax: -1, ay: 0, az: 0, gx: 0, gy: 0, gz: 0, sensorTimestampMs: time
      });
      hold.sample({ ...reading, receivedAt: time, ...overrides });
      time += 20;
    }
  }
  feed(2040);
  assert.equal(passes, 2);
  feed(20, { isStationary: false });
  assert.equal(phase, 'moving');
  assert.equal(filter.isCalibrated(), false);
  feed(20, { ax: -.6, az: .8 });
  assert.equal(phase, 'upright');
  feed(1200);
  time += 600;
  feed(20);
  assert.equal(progress, 0);
  assert.equal(filter.isCalibrated(), false);
  feed(2980);
  assert.equal(phase, 'hold');
  feed(20);
  assert.equal(phase, 'done');
  assert.equal(passes, 6);
  assert.equal(filter.isCalibrated(), true);
});

test('Closing the Bluetooth chooser waits for an explicit retry', async t => {
  const { createImuConnectionModel } = await import('../src/features/imu/model/imuConnectionModel.js');
  const requests = [];
  const original = Object.getOwnPropertyDescriptor(navigator, 'bluetooth');
  t.after(() => {
    if (original) Object.defineProperty(navigator, 'bluetooth', original);
    else delete navigator.bluetooth;
  });
  Object.defineProperty(navigator, 'bluetooth', {
    configurable: true,
    value: {
      async requestDevice(options) {
        requests.push(options);
        throw new DOMException('User cancelled the requestDevice() chooser.', 'NotFoundError');
      }
    }
  });
  const imu = createImuConnectionModel();
  await imu.toggleConnection();
  assert.equal(requests.length, 1);
  for (const namePrefix of ['BIBOU', 'Bibou', 'bibou', 'KINEO', 'Kineo', 'kineo', 'Nano 33 BLE']) {
    assert.ok(requests[0].filters.some(filter => filter.namePrefix === namePrefix));
  }
  assert.equal(imu.getState().status, 'cancelled');
  assert.equal(imu.getState().isBusy, false);
  assert.equal(imu.getState().error, '');
  await imu.toggleConnection();
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[1], requests[0]);
  assert.equal(requests[1].acceptAllDevices, undefined);
});

test('A missing Bluetooth adapter is reported as a connection error', async t => {
  const { createImuConnectionModel } = await import('../src/features/imu/model/imuConnectionModel.js');
  const original = Object.getOwnPropertyDescriptor(navigator, 'bluetooth');
  t.after(() => {
    if (original) Object.defineProperty(navigator, 'bluetooth', original);
    else delete navigator.bluetooth;
  });
  Object.defineProperty(navigator, 'bluetooth', {
    configurable: true,
    value: {
      async requestDevice() {
        throw new DOMException('Bluetooth adapter not available.', 'NotFoundError');
      }
    }
  });
  const imu = createImuConnectionModel();
  await imu.toggleConnection();
  assert.equal(imu.getState().status, 'error');
  assert.equal(imu.getState().error, 'Bluetooth adapter not available.');
});

test('Posture guidance responds to a sustained horizontal thigh and resets on signal loss', () => {
  let phase, progress;
  const hold = createHold({
    saveCalibration: () => () => {},
    tareSample: () => assert.fail('Unexpected tare')
  }, (state, elapsed) => { phase = state; progress = elapsed; });
  function sample(receivedAt, ax, isStationary = true) {
    hold.sample({ receivedAt, ax, ay: 0, az: Math.sqrt(1 - ax * ax), norm: 1, isStationary });
  }
  sample(-100, 0, false);
  assert.equal(phase, 'moving');
  sample(0, 0);
  sample(300, .05);
  assert.equal(phase, 'checking');
  sample(900, 0);
  assert.equal(phase, 'checking');
  sample(1150, 0);
  sample(1400, -.1);
  assert.equal(phase, 'horizontal');
  sample(1450, -.5, false);
  assert.equal(phase, 'rising');
  sample(1550, -.8);
  assert.equal(phase, 'upright');
  sample(1600, 1);
  assert.equal(phase, 'inverted');
  sample(1650, -1, false);
  assert.equal(phase, 'moving');
  assert.equal(progress, 0);
  sample(1700, -1);
  assert.equal(phase, 'hold');
  assert.equal(progress, 0);
  sample(1800, -1);
  assert.equal(progress, 100);
  sample(1900, 0);
  assert.equal(progress, 0);
});
