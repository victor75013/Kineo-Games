import { createImuSignalFilter } from '../lib/imuSignalFilter.js';
import { parseImuMeasurement } from '../lib/parseImuMeasurement.js';
import { connectSerialImu } from '../api/webSerialImuConnector.js';
import { connectBluetoothImu } from '../api/webBluetoothImuConnector.js';

export function createImuConnectionModel() {
  const bluetooth = navigator.bluetooth;
  const serial = navigator.serial;
  const filter = createImuSignalFilter();
  const listeners = new Set();
  let state = { status: 'idle' };
  let serialConnection;
  let bluetoothConnection;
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
    bluetoothConnection?.close();
    bluetoothConnection = null;
    roll = null;
    orientation = null;
    telemetry = null;
    filter.reset();
  }

  function onDisconnected() {
    clearConnection();
    setState({ status: 'idle' });
  }

  async function disconnectUsb(connection, error = '') {
    if (serialConnection !== connection) return;
    serialConnection = null;
    clearConnection();
    setState({ status: 'disconnecting', transport: 'usb' });
    await connection.close();
    setState(error ? { status: 'error', transport: 'usb', error } : { status: 'idle' });
  }

  async function toggleUsb() {
    if (state.status === 'connected') {
      if (serialConnection && !state.restarting) await disconnectUsb(serialConnection);
      return;
    }
    if (!serial || state.status === 'connecting' || state.status === 'disconnecting') return;
    setState({ status: 'connecting', transport: 'usb' });
    try {
      const connection = await connectSerialImu(serial);
      serialConnection = connection;
      setState({ status: 'connected', transport: 'usb', name: 'Arduino Nano 33 BLE', hasData: false });
      const lost = () => disconnectUsb(connection, 'Le port USB a été interrompu. Vérifie le câble puis reconnecte le capteur.');
      void connection.read(parsed => {
        if (serialConnection === connection && !state.restarting) receiveSample(parsed);
      }).then(lost, lost);
    } catch (error) {
      if (serialConnection) await disconnectUsb(serialConnection, error.message);
      else if (error.name === 'NotFoundError') setState({ status: 'idle' });
      else setState({
        status: 'error', transport: 'usb', error: `Impossible d’ouvrir le port USB. Ferme le moniteur série s’il est ouvert. ${error.message}`
      });
    }
  }

  async function restartUsb() {
    const connection = serialConnection;
    if (!connection || state.status !== 'connected' || state.restarting) return;
    roll = null;
    orientation = null;
    telemetry = null;
    filter.reset();
    setState({ ...state, hasData: false, restarting: true, error: '' });
    try {
      await connection.restart();
      if (serialConnection === connection) setState({ ...state, restarting: false });
    } catch (error) {
      if (serialConnection === connection) setState({
        ...state, restarting: false, error: error.message || 'Impossible de relancer les mesures.'
      });
    }
  }

  async function toggleConnection() {
    if (state.status === 'connected') {
      if (!serialConnection) onDisconnected();
      return;
    }
    if (!bluetooth || state.status === 'connecting' || state.status === 'disconnecting') return;
    setState({ status: 'connecting', transport: 'bluetooth' });

    try {
      bluetoothConnection = await connectBluetoothImu(bluetooth, {
        onData(packet) {
          const parsed = parseImuMeasurement(packet);
          if (parsed.format !== 'fallback') receiveSample(parsed);
        },
        onProgress: message => setState({ ...state, message }),
        onDisconnected
      });
      if (!bluetoothConnection) {
        setState({ status: 'idle', message: 'Aucun capteur sélectionné. Vérifie que le capteur est allumé et diffuse en BLE.' });
        return;
      }
      setState({ status: 'connected', transport: 'bluetooth', name: bluetoothConnection.name, hasData: roll !== null });
    } catch (error) {
      clearConnection();
      setState({ status: 'error', transport: 'bluetooth', error: error.message });
    }
  }

  function getRoll() {
    return state.status === 'connected' && performance.now() - lastSample < 500 ? roll : null;
  }

  return {
    supportsBluetooth: Boolean(bluetooth),
    supportsUsb: Boolean(serial),
    subscribe(listener) {
      listeners.add(listener);
      listener(state);
    },
    toggleConnection,
    toggleUsb,
    restartUsb,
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
