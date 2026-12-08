import { createImuSignalFilter } from '../lib/imuSignalFilter.js';
import { parseImuMeasurement } from '../lib/parseImuMeasurement.js';
import { createWebBluetoothImuConnector } from '../api/webBluetoothImuConnector.js';

export function createImuConnectionModel() {
  const connector = createWebBluetoothImuConnector();
  const filter = createImuSignalFilter();
  const listeners = new Set();
  let state = { status: 'idle' };
  let unsubscribeDisconnect = () => {};
  let roll = null;
  let orientation = null;
  let telemetry = null;
  let lastSample = 0;

  function setState(next) {
    state = next;
    listeners.forEach(listener => listener(state));
  }

  function receiveSample(parsed) {
    const sample = filter.process(parsed);
    if (!Number.isFinite(sample?.roll)) return;
    lastSample = performance.now();
    if (!filter.isCalibrated()) {
      filter.tare();
      roll = 0;
      telemetry = { ...sample, roll: 0, pitch: 0, yaw: 0, receivedAt: lastSample };
    } else {
      roll = sample.roll;
      orientation = sample.quaternion;
      telemetry = { ...sample, receivedAt: lastSample };
    }
    if (state.status === 'connected' && !state.hasData) setState({ ...state, hasData: true });
  }

  function clearConnection() {
    unsubscribeDisconnect();
    unsubscribeDisconnect = () => {};
    connector.disconnect();
    roll = null;
    orientation = null;
    telemetry = null;
    filter.reset();
  }

  function onDisconnected() {
    clearConnection();
    setState({ status: 'idle' });
  }

  async function toggleConnection() {
    if (state.status === 'connected') {
      onDisconnected();
      return;
    }
    if (!connector.isSupported() || state.status === 'connecting') return;
    setState({ status: 'connecting' });

    try {
      const device = await connector.connect({
        onData(packet) {
          const parsed = parseImuMeasurement(packet);
          if (parsed.format !== 'fallback') receiveSample(parsed);
        },
        onProgress: ({ message }) => setState({ ...state, message })
      });
      unsubscribeDisconnect = connector.onDisconnected(onDisconnected);
      setState({ status: 'connected', name: device.name, hasData: roll !== null });
    } catch (error) {
      clearConnection();
      setState({ status: 'error', error: error.message });
    }
  }

  function getRoll() {
    return state.status === 'connected' && performance.now() - lastSample < 500 ? roll : null;
  }

  return {
    supportsBluetooth: connector.isSupported(),
    subscribe(listener) {
      listeners.add(listener);
      listener(state);
    },
    toggleConnection,
    calibrate() {
      if (state.status === 'connected' && getRoll() !== null) {
        filter.tare();
        roll = null;
        orientation = null;
        telemetry = null;
      }
    },
    getRoll,
    getTelemetry: () => state.status === 'connected' ? telemetry : null,
    getOrientation: () => getRoll() === null ? null : orientation
  };
}
