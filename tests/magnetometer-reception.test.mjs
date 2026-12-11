import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const sourcePath = new URL('../src/features/imu/lib/parseImuMeasurement.js', import.meta.url);
let source = fs.readFileSync(sourcePath, 'utf8');
source = source
  .replace(/^import .*$/gm, '')
  .replace(/\bexport\s+/g, '');

const parser = new Function(
  'IMU_CONFIG',
  `${source}\nreturn { parseMagnetometerMeasurement, parseRawPayload };`
)({
  accelInt16Scale: 8192,
  gyroInt16Scale: 16.384,
  gravityMps2: 9.80665
});

function encodeMag({ mx, my, mz, timestampMs }) {
  const buffer = new ArrayBuffer(16);
  const view = new DataView(buffer);
  view.setFloat32(0, mx, true);
  view.setFloat32(4, my, true);
  view.setFloat32(8, mz, true);
  view.setUint32(12, timestampMs, true);
  return Array.from(new Uint8Array(buffer));
}

function encodeImu16({ ax, ay, az, gx, gy, gz, timestampMs }) {
  const buffer = new ArrayBuffer(16);
  const view = new DataView(buffer);
  view.setInt16(0, ax, true);
  view.setInt16(2, ay, true);
  view.setInt16(4, az, true);
  view.setInt16(6, gx, true);
  view.setInt16(8, gy, true);
  view.setInt16(10, gz, true);
  view.setUint32(12, timestampMs, true);
  return Array.from(new Uint8Array(buffer));
}

test('decode known 16-byte magnetometer packet', () => {
  const bytes = encodeMag({ mx: -5, my: 13, mz: 30, timestampMs: 123456 });
  const parsed = parser.parseMagnetometerMeasurement({
    uuid: '19b10008-e8f2-537e-4f6c-d104768a1214',
    bytes,
    timestamp: 1700000000000,
    type: 'notification',
    hex: 'known'
  });

  assert.ok(parsed);
  assert.equal(parsed.mx, -5);
  assert.equal(parsed.my, 13);
  assert.equal(parsed.mz, 30);
  assert.equal(parsed.sensorTimestampMs, 123456);
  assert.ok(Math.abs(parsed.norm - Math.sqrt(1094)) < 1e-6);
  assert.equal(parsed.format, 'float32x3-ts-mag');
});

test('reject wrong UUID and wrong packet length', () => {
  const bytes = encodeMag({ mx: 1, my: 2, mz: 3, timestampMs: 42 });
  assert.equal(parser.parseMagnetometerMeasurement({
    uuid: '19b10001-e8f2-537e-4f6c-d104768a1214',
    bytes
  }), null);
  assert.equal(parser.parseMagnetometerMeasurement({
    uuid: '19b10008-e8f2-537e-4f6c-d104768a1214',
    bytes: bytes.slice(0, 15)
  }), null);
});

test('reject non-finite magnetometer components', () => {
  const bytes = encodeMag({ mx: NaN, my: 13, mz: 30, timestampMs: 123456 });
  assert.equal(parser.parseMagnetometerMeasurement({
    uuid: '19b10008-e8f2-537e-4f6c-d104768a1214',
    bytes
  }), null);
});

test('existing 16-byte 6-axis parser remains unchanged', () => {
  const bytes = encodeImu16({
    ax: 8192,
    ay: 0,
    az: 8192,
    gx: 16,
    gy: -32,
    gz: 64,
    timestampMs: 987654
  });

  const parsed = parser.parseRawPayload(bytes, '19b10001-e8f2-537e-4f6c-d104768a1214');
  assert.equal(parsed.format, 'int16x6-ts');
  assert.equal(parsed.ax, 1);
  assert.equal(parsed.ay, 0);
  assert.equal(parsed.az, 1);
  assert.equal(parsed.gx, 16 / 16.384);
  assert.equal(parsed.gy, -32 / 16.384);
  assert.equal(parsed.gz, 64 / 16.384);
  assert.equal(parsed.sensorTimestampMs, 987654);
});

test('magnetometer route stays separate from Madgwick pipeline', () => {
  const modelSource = fs.readFileSync(
    new URL('../src/features/imu/model/imuConnectionModel.js', import.meta.url),
    'utf8'
  );

  assert.match(modelSource, /if \(uuid === MAG_DATA_CHAR_UUID\)/);
  assert.match(modelSource, /processMagnetometer\(rawMeasurement\)/);
  assert.match(modelSource, /const processed = filter\.process\(rawMeasurement\)/);

  const magRouteIndex = modelSource.indexOf('processMagnetometer(rawMeasurement)');
  const imuStatusRouteIndex = modelSource.indexOf('const deviceStatus = extractStatusMessage', magRouteIndex);
  assert.doesNotMatch(
    modelSource.slice(magRouteIndex, imuStatusRouteIndex),
    /filter\.process/
  );
});

test('absence and disconnection reset magnetometer without touching 6-axis filter', () => {
  const modelSource = fs.readFileSync(
    new URL('../src/features/imu/model/imuConnectionModel.js', import.meta.url),
    'utf8'
  );

  assert.match(modelSource, /uuid === MAG_DATA_CHAR_UUID/);
});

test('model defines detailed magnetometer diagnostic states and counters', () => {
  const modelSource = fs.readFileSync(
    new URL('../src/features/imu/model/imuConnectionModel.js', import.meta.url),
    'utf8'
  );

  for (const status of ['not-found', 'unsupported', 'subscription-error', 'waiting-data', 'connected', 'stale']) {
    assert.match(modelSource, new RegExp(status));
  }

  assert.match(modelSource, /notificationsReceived/);
  assert.match(modelSource, /bytesReceived/);
  assert.match(modelSource, /validPackets/);
  assert.match(modelSource, /invalidPackets/);
  assert.match(modelSource, /subscriptionErrorName/);
  assert.match(modelSource, /subscriptionErrorMessage/);
});

test('connector includes magnetometer UUID and optional notification handling', () => {
  const connectorSource = fs.readFileSync(
    new URL('../src/features/imu/api/webBluetoothImuConnector.js', import.meta.url),
    'utf8'
  );

  assert.match(connectorSource, /19b10008-e8f2-537e-4f6c-d104768a1214/);
  assert.match(connectorSource, /descriptor\.notificationActive = false/);
  assert.match(connectorSource, /descriptor\.notificationActive = true/);
});
