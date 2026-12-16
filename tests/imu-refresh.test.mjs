import test from 'node:test';
import assert from 'node:assert/strict';
import { createImuConnectionModel } from '../src/features/imu/model/imuConnectionModel.js';
import { MAG_DATA_CHAR_UUID } from '../src/features/imu/lib/parseImuMeasurement.js';

test('BLE bursts update sensor state immediately and share one UI refresh', async t => {
  function characteristic(uuid) {
    return Object.assign(new EventTarget(), {
      uuid, properties: { notify: true },
      async startNotifications() {},
      async stopNotifications() {}
    });
  }
  const motion = characteristic('19b10001-e8f2-537e-4f6c-d104768a1214');
  const magnetometer = characteristic(MAG_DATA_CHAR_UUID);
  const service = { async getCharacteristics() { return [motion, magnetometer]; } };
  const device = Object.assign(new EventTarget(), {
    gatt: {
      async connect() { return this; },
      async getPrimaryService() { return service; },
      async getPrimaryServices() { return [service]; }
    }
  });
  const bluetooth = Object.getOwnPropertyDescriptor(navigator, 'bluetooth');
  Object.defineProperty(navigator, 'bluetooth', {
    configurable: true, value: { async requestDevice() { return device; } }
  });
  t.after(() => {
    if (bluetooth) Object.defineProperty(navigator, 'bluetooth', bluetooth);
    else delete navigator.bluetooth;
  });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(performance, 'now', () => 100);

  const imu = createImuConnectionModel();
  t.after(imu.disconnect);
  await imu.connect();
  const snapshots = [];
  const samples = [];
  imu.subscribe(state => snapshots.push(state));
  imu.onSample(sample => samples.push(sample));

  function notify(target, length, values, timestamp) {
    target.value = new DataView(new ArrayBuffer(length));
    values.forEach((value, index) => target.value.setFloat32(index * 4, value, true));
    if (timestamp !== undefined) target.value.setUint32(12, timestamp, true);
    target.dispatchEvent(new Event('characteristicvaluechanged'));
  }
  for (let i = 0; i < 10; i++) {
    notify(motion, 16, [], i * 20);
    notify(magnetometer, 16, [30, 0, 0], i * 20);
    notify(magnetometer, 4, []);
  }

  assert.equal(samples.length, 10);
  assert.equal(imu.getTelemetry(), samples.at(-1));
  assert.equal(imu.getState().magData.notificationsReceived, 20);
  assert.equal(imu.getState().magData.validPackets, 10);
  assert.equal(imu.getState().magData.invalidPackets, 10);
  assert.equal(snapshots.length, 2);
  t.mock.timers.tick(34);
  assert.equal(snapshots.length, 3);
  assert.equal(snapshots.at(-1).magData.notificationsReceived, 20);
  assert.equal(snapshots.at(-1).imuData, samples.at(-1));
});
