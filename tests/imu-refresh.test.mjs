import test from 'node:test';
import assert from 'node:assert/strict';
import { createImuConnectionModel } from '../src/features/imu/model/imuConnectionModel.js';
import { MAG_DATA_CHAR_UUID } from '../src/features/imu/lib/parseImuMeasurement.js';
import { createEmgConnection } from '../src/features/emg/EmgConnection.js';
import { EMG_DATA_CHAR_UUID } from '../src/features/emg/parseEmgPacket.js';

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
  const emgCharacteristic = characteristic(EMG_DATA_CHAR_UUID);
  const service = { async getCharacteristics() { return [motion, magnetometer, emgCharacteristic]; } };
  const device = Object.assign(new EventTarget(), {
    gatt: {
      async connect() { return this; },
      async getPrimaryService() { return service; },
      async getPrimaryServices() { return [service]; }
    }
  });
  let chooserCalls = 0;
  const bluetooth = Object.getOwnPropertyDescriptor(navigator, 'bluetooth');
  Object.defineProperty(navigator, 'bluetooth', {
    configurable: true, value: { async requestDevice() { chooserCalls++; return device; } }
  });
  t.after(() => {
    if (bluetooth) Object.defineProperty(navigator, 'bluetooth', bluetooth);
    else delete navigator.bluetooth;
  });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(performance, 'now', () => 100);

  const imu = createImuConnectionModel();
  const emg = createEmgConnection(null, imu);
  const emgSamples = [];
  emg.onSample(sample => emgSamples.push(sample));
  t.after(imu.disconnect);
  await emg.connect();
  await imu.connect();
  assert.equal(chooserCalls, 1);
  assert.equal(emg.isConnected(), true);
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
  const emgPacket = new DataView(new ArrayBuffer(24), 2, 20);
  emgPacket.setUint32(0, 0xfffffff0, true);
  for (let i = 0; i < 8; i++) emgPacket.setUint16(4 + i * 2, 3600 - i, true);
  emgCharacteristic.value = emgPacket;
  emgCharacteristic.dispatchEvent(new Event('characteristicvaluechanged'));
  emgCharacteristic.dispatchEvent(new Event('characteristicvaluechanged'));
  emgPacket.setUint32(0, 0, true);
  emgCharacteristic.dispatchEvent(new Event('characteristicvaluechanged'));
  notify(emgCharacteristic, 4, []);
  assert.equal(emgSamples.length, 16);
  assert.deepEqual(emgSamples.slice(0, 8).map(sample => sample.emg), [3600, 3599, 3598, 3597, 3596, 3595, 3594, 3593]);
  assert.equal(emg.getSignal().emg, 3600);
  assert.equal(emg.getSignal(201), undefined);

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
  imu.disconnect();
  assert.equal(emg.isConnected(), false);
  assert.equal(emg.getSignal(), undefined);
});
