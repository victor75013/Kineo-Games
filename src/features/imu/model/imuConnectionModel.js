import { createWebBluetoothImuConnector } from '../api/webBluetoothImuConnector.js';
import { createImuSignalFilter } from '../lib/imuSignalFilter.js';
import { IMU_CONFIG } from '../config/imuConfig.js';

const INITIAL_STATE = {
  status: 'idle',
  isBusy: false,
  isSupported: false,
  deviceName: '',
  error: '',
  scanProgress: 0,
  scanMessage: '',
  scanLog: [],
  imuData: null,
  dataHistory: [],
  characteristics: []
};

export function createImuConnectionModel() {
  const connector = createWebBluetoothImuConnector();
  const filter = createImuSignalFilter();
  const listeners = new Set();
  let disposeDisconnection = () => {};
  let state = {
    ...INITIAL_STATE,
    isSupported: connector.isSupported()
  };

  function emit() {
    listeners.forEach((listener) => listener({ ...state }));
  }

  function setState(nextState) {
    state = {
      ...state,
      ...nextState
    };
    emit();
  }

  function pushScanLog(message) {
    const nextLog = [...state.scanLog, message].slice(-8);
    setState({ scanLog: nextLog });
  }

  function handleProgressUpdate(update) {
    const progress = typeof update.progress === 'number' ? Math.max(0, Math.min(100, Math.round(update.progress))) : state.scanProgress;
    const message = update.message || state.scanMessage;

    setState({
      scanProgress: progress,
      scanMessage: message
    });

    if (update.log && update.message) {
      pushScanLog(update.message);
    }
  }

  async function connect() {
    if (!state.isSupported || state.isBusy || state.status === 'connected') {
      return;
    }

    setState({
      status: 'connecting',
      isBusy: true,
      error: '',
      scanProgress: 2,
      scanMessage: 'Initialisation connexion IMU BLE',
      scanLog: ['Initialisation connexion IMU BLE']
    });

    try {
      const device = await connector.connect({
        onProgress: handleProgressUpdate,
        onData: (rawMeasurement) => {
          const processed = filter.process(rawMeasurement);
          if (!processed) {
            return;
          }

          processed.hex = rawMeasurement.hex || '';

          setState({
            imuData: processed,
            dataHistory: [...state.dataHistory, processed].slice(-IMU_CONFIG.maxHistoryPoints)
          });
        }
      });

      disposeDisconnection();
      disposeDisconnection = connector.onDisconnected(() => {
        filter.reset();
        setState({
          status: 'idle',
          isBusy: false,
          deviceName: '',
          scanProgress: 0,
          scanMessage: '',
          scanLog: [],
          imuData: null,
          dataHistory: [],
          characteristics: []
        });
      });

      setState({
        status: 'connected',
        isBusy: false,
        deviceName: device.name,
        error: '',
        scanProgress: 100,
        scanMessage: `Connecte via ${device.scanMethod} - ${device.servicesCount} service(s)`,
        scanLog: [...state.scanLog, `Scan: ${device.candidatesCount} appareil(s)`, `Services: ${device.servicesCount}`].slice(-8),
        characteristics: device.characteristics || []
      });
    } catch (error) {
      setState({
        status: 'error',
        isBusy: false,
        error: error instanceof Error ? error.message : 'Connexion impossible',
        scanMessage: 'Connexion BLE interrompue'
      });

      pushScanLog(error instanceof Error ? error.message : 'Connexion impossible');
    }
  }

  function disconnect() {
    disposeDisconnection();
    disposeDisconnection = () => {};
    connector.disconnect();
    filter.reset();
    setState({
      status: 'idle',
      isBusy: false,
      deviceName: '',
      error: '',
      scanProgress: 0,
      scanMessage: '',
      scanLog: [],
      imuData: null,
      dataHistory: [],
      characteristics: []
    });
  }

  function calibrate() {
    filter.tare();
    // Le prochain paquet aura déjà le tarage appliqué via filter.process()
  }

  function resetCalibration() {
    filter.resetTare();
  }

  async function toggleConnection() {
    if (state.status === 'connected') {
      disconnect();
      return;
    }

    await connect();
  }

  function subscribe(listener) {
    listeners.add(listener);
    listener({ ...state });

    return () => {
      listeners.delete(listener);
    };
  }

  function getState() {
    return { ...state };
  }

  return {
    subscribe,
    getState,
    connect,
    disconnect,
    toggleConnection,
    calibrate,
    resetCalibration,
    isCalibrated: () => filter.isCalibrated()
  };
}