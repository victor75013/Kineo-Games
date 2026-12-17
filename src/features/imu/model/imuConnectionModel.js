import { createWebBluetoothImuConnector, DeviceSelectionCancelled } from '../api/webBluetoothImuConnector.js';
import { createImuSignalFilter } from '../lib/imuSignalFilter.js';
import { IMU_CONFIG } from '../config/imuConfig.js';
import { parseMagnetometerMeasurement, MAG_DATA_CHAR_UUID } from '../lib/parseImuMeasurement.js';

const INITIAL_STATE = {
  status: 'idle',
  isBusy: false,
  isSupported: false,
  deviceName: '',
  deviceStatus: '',
  error: '',
  scanProgress: 0,
  scanMessage: '',
  scanLog: [],
  imuData: null,
  dataHistory: [],
  magData: {
    status: 'not-found',
    serviceUuid: null,
    characteristicUuid: null,
    properties: null,
    subscription: 'not-attempted',
    subscriptionErrorName: null,
    subscriptionErrorMessage: null,
    mx: null,
    my: null,
    mz: null,
    norm: null,
    sensorTimestampMs: null,
    receptionFrequencyHz: 0,
    ageMs: null,
    receivedAtMs: null,
    notificationsReceived: 0,
    bytesReceived: 0,
    validPackets: 0,
    invalidPackets: 0,
    hex: ''
  },
  characteristics: []
};

const KNOWN_STATUS_MESSAGES = new Set(['READY', 'OK', 'INIT']);

function extractStatusMessage(rawMeasurement) {
  const bytes = rawMeasurement?.bytes;
  if (!Array.isArray(bytes) || bytes.length === 0 || bytes.length > 32) {
    return null;
  }

  const isPrintableAscii = bytes.every((b) => (b >= 32 && b <= 126) || b === 0 || b === 10 || b === 13);
  if (!isPrintableAscii) {
    return null;
  }

  const text = String.fromCharCode(...bytes.filter((b) => b !== 0)).trim().toUpperCase();
  return KNOWN_STATUS_MESSAGES.has(text) ? text : null;
}

export function createImuConnectionModel() {
  const connector = createWebBluetoothImuConnector();
  const filter = createImuSignalFilter();
  const sampleListeners = new Set();
  const listeners = new Set();
  let disposeDisconnection = () => {};
  let reconnectCancelled = false;
  let magStaleTimer = null;
  let magConnectedAtMs = null;
  const magReceptionTimes = [];
  const UI_REFRESH_INTERVAL_MS = 1000 / 30;
  let uiRefreshTimer = null;
  let lastUiRefreshAt = 0;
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

    clearUiRefreshTimer();
    clearMagStaleTimer();
    filter.reset();
    resetMagData('not-found');

    try {
      const device = await connector.connect({
        onProgress: handleProgressUpdate,
        onData: (rawMeasurement) => {
          const uuid = typeof rawMeasurement?.uuid === 'string'
            ? rawMeasurement.uuid.trim().toLowerCase()
            : '';

          if (uuid === MAG_DATA_CHAR_UUID) {
            if (rawMeasurement.type === 'notification') {
              processMagnetometer(rawMeasurement);
            }
            return;
          }

          const deviceStatus = extractStatusMessage(rawMeasurement);
          if (deviceStatus) {
            setState({
              deviceStatus,
              scanMessage: `Capteur pret (${deviceStatus})`,
              scanLog: [...state.scanLog, `Statut capteur: ${deviceStatus}`].slice(-8)
            });
            return;
          }

          const processed = filter.process(rawMeasurement);
          if (!processed) {
            return;
          }

          processed.hex = rawMeasurement.hex || '';
          processed.receivedAt = performance.now();
          if (state.status === 'connected') sampleListeners.forEach(fn => fn(processed));

          setSensorState({
            imuData: processed,
            dataHistory: [...state.dataHistory, processed].slice(-IMU_CONFIG.maxHistoryPoints)
          });
        }
      });

      const magDescriptor = (device.characteristics || []).find((characteristic) =>
        characteristic.uuid?.toLowerCase() === MAG_DATA_CHAR_UUID
      );

      if (!magDescriptor) {
        clearMagStaleTimer();
        resetMagData('not-found');
      } else if (!magDescriptor.notify && !magDescriptor.indicate) {
        clearMagStaleTimer();
        resetMagData('unsupported', {
          serviceUuid: device.serviceUuid || null,
          characteristicUuid: magDescriptor.uuid,
          properties: {
            read: !!magDescriptor.read,
            notify: !!magDescriptor.notify,
            indicate: !!magDescriptor.indicate,
            write: !!magDescriptor.write
          },
          subscription: magDescriptor.subscription || 'unsupported'
        });
      } else if (!magDescriptor.notificationActive) {
        clearMagStaleTimer();
        resetMagData('subscription-error', {
          serviceUuid: device.serviceUuid || null,
          characteristicUuid: magDescriptor.uuid,
          properties: {
            read: !!magDescriptor.read,
            notify: !!magDescriptor.notify,
            indicate: !!magDescriptor.indicate,
            write: !!magDescriptor.write
          },
          subscription: 'subscription-error',
          subscriptionErrorName: magDescriptor.subscriptionErrorName || null,
          subscriptionErrorMessage: magDescriptor.subscriptionErrorMessage || null
        });
      } else {
        resetMagData('waiting-data', {
          serviceUuid: device.serviceUuid || null,
          characteristicUuid: magDescriptor.uuid,
          properties: {
            read: !!magDescriptor.read,
            notify: !!magDescriptor.notify,
            indicate: !!magDescriptor.indicate,
            write: !!magDescriptor.write
          },
          subscription: 'subscribed'
        });
        startMagStaleTimer();
      }

      disposeDisconnection();
      reconnectCancelled = false;
      disposeDisconnection = connector.onDisconnected(async () => {
        clearUiRefreshTimer();
        clearMagStaleTimer();
        filter.reset();
        if (typeof connector.reconnect !== 'function') {
          setState({
            status: 'idle',
            isBusy: false,
            deviceName: '',
            deviceStatus: '',
            scanProgress: 0,
            scanMessage: '',
            scanLog: [],
            imuData: null,
            dataHistory: [],
            characteristics: []
          });
          return;
        }

        setState({
          status: 'reconnecting',
          isBusy: true,
          deviceStatus: 'Capteur déconnecté, reconnexion en cours...',
          error: ''
        });

        for (let attempt = 0; attempt < 15; attempt += 1) {
          if (reconnectCancelled) return;
          const ok = await connector.reconnect();
          if (reconnectCancelled) return;
          if (ok) {
            startMagStaleTimer();
            setState({
              status: 'connected',
              isBusy: false,
              deviceStatus: 'Reconnecté',
              error: ''
            });
            return;
          }
          await new Promise(resolve => setTimeout(resolve, 1000));
        }

        if (!reconnectCancelled) {
          setState({
            status: 'idle',
            isBusy: false,
            deviceName: '',
            deviceStatus: '',
            scanProgress: 0,
            scanMessage: '',
            scanLog: [],
            imuData: null,
            dataHistory: [],
            characteristics: []
          });
        }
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
      if (error instanceof DeviceSelectionCancelled) {
        setState({
          status: 'cancelled', isBusy: false, error: '',
          scanMessage: 'Sélection annulée', scanProgress: 0
        });
        return;
      }
      resetMagData('not-found', {
        characteristicUuid: MAG_DATA_CHAR_UUID,
        subscription: 'service-error',
        subscriptionErrorName: error instanceof Error ? error.name : 'UnknownError',
        subscriptionErrorMessage: error instanceof Error ? error.message : String(error)
      });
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
    reconnectCancelled = true;
    clearUiRefreshTimer();
    clearMagStaleTimer();
    disposeDisconnection();
    disposeDisconnection = () => {};
    connector.disconnect();
    filter.reset();
    setState({
      status: 'idle',
      isBusy: false,
      deviceName: '',
      deviceStatus: '',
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
    if (!getTelemetry()) return;
    filter.tare();
    setState({ imuData: null, dataHistory: [] });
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

  function resetMagData(status = 'not-found', overrides = {}) {
    magReceptionTimes.length = 0;
    magConnectedAtMs = ['connected', 'waiting-data'].includes(status) ? performance.now() : null;
    setState({
      magData: {
        status,
        serviceUuid: null,
        characteristicUuid: null,
        properties: null,
        subscription: 'not-attempted',
        subscriptionErrorName: null,
        subscriptionErrorMessage: null,
        mx: null,
        my: null,
        mz: null,
        norm: null,
        sensorTimestampMs: null,
        receptionFrequencyHz: 0,
        ageMs: status === 'waiting-data' ? 0 : null,
        receivedAtMs: null,
        notificationsReceived: 0,
        bytesReceived: 0,
        validPackets: 0,
        invalidPackets: 0,
        hex: '',
        ...overrides
      }
    });
  }

  function clearMagStaleTimer() {
    if (magStaleTimer !== null) {
      clearInterval(magStaleTimer);
      magStaleTimer = null;
    }
  }

  function updateMagStaleStatus() {
    const magData = state.magData;
    const referenceMs = magData?.receivedAtMs ?? magConnectedAtMs;
    if (referenceMs == null) {
      return;
    }

    const now = performance.now();
    const ageMs = Math.max(0, now - referenceMs);
    const status = ageMs >= IMU_CONFIG.magStaleThresholdMs
      ? 'stale'
      : (magData.status === 'waiting-data' ? 'waiting-data' : 'connected');

    if (magData.status !== status || magData.ageMs !== ageMs) {
      setSensorState({
        magData: {
          ...magData,
          status,
          ageMs
        }
      });
    }
  }

  function startMagStaleTimer() {
    clearMagStaleTimer();
    magStaleTimer = setInterval(updateMagStaleStatus, 250);
  }

  function clearUiRefreshTimer() {
    if (uiRefreshTimer !== null) {
      clearTimeout(uiRefreshTimer);
      uiRefreshTimer = null;
    }
    lastUiRefreshAt = 0;
  }

  function scheduleUiRefresh() {
    const now = performance.now();
    const elapsed = now - lastUiRefreshAt;

    if (lastUiRefreshAt === 0 || elapsed >= UI_REFRESH_INTERVAL_MS) {
      if (uiRefreshTimer !== null) {
        clearTimeout(uiRefreshTimer);
        uiRefreshTimer = null;
      }
      lastUiRefreshAt = now;
      emit();
      return;
    }

    if (uiRefreshTimer === null) {
      uiRefreshTimer = setTimeout(() => {
        uiRefreshTimer = null;
        lastUiRefreshAt = performance.now();
        emit();
      }, UI_REFRESH_INTERVAL_MS - elapsed);
    }
  }

  function setSensorState(nextState) {
    state = {
      ...state,
      ...nextState
    };
    scheduleUiRefresh();
  }

  function processMagnetometer(rawMeasurement) {
    const bytesLength = rawMeasurement?.bytes?.length || 0;
    const currentMagData = state.magData;
    const notificationsReceived = (currentMagData.notificationsReceived || 0) + 1;
    const bytesReceived = (currentMagData.bytesReceived || 0) + bytesLength;

    const mag = parseMagnetometerMeasurement(rawMeasurement, true);
    if (!filter.setMagnetometerMeasurement(mag)) {
      setSensorState({
        magData: {
          ...currentMagData,
          notificationsReceived,
          bytesReceived,
          invalidPackets: (currentMagData.invalidPackets || 0) + 1
        }
      });
      return;
    }

    const receivedAtMs = performance.now();
    magReceptionTimes.push(receivedAtMs);

    const windowSize = IMU_CONFIG.magReceptionWindowSize || 10;
    while (magReceptionTimes.length > windowSize) {
      magReceptionTimes.shift();
    }

    let receptionFrequencyHz = 0;
    if (magReceptionTimes.length >= 2) {
      let totalDelta = 0;
      for (let i = 1; i < magReceptionTimes.length; i += 1) {
        totalDelta += magReceptionTimes[i] - magReceptionTimes[i - 1];
      }
      const averageDeltaMs = totalDelta / (magReceptionTimes.length - 1);
      receptionFrequencyHz = averageDeltaMs > 0
        ? 1000 / averageDeltaMs
        : 0;
    }

    setSensorState({
      magData: {
        ...currentMagData,
        status: 'connected',
        mx: mag.mx,
        my: mag.my,
        mz: mag.mz,
        norm: mag.norm,
        sensorTimestampMs: mag.sensorTimestampMs,
        receptionFrequencyHz,
        ageMs: 0,
        receivedAtMs,
        notificationsReceived,
        bytesReceived,
        validPackets: (currentMagData.validPackets || 0) + 1,
        hex: mag.hex
      }
    });
  }

  function getLatestOrientation() {
    const measurement = state.imuData;
    if (!measurement) return null;

    return {
      quaternion: measurement.quaternion,
      roll: measurement.roll,
      pitch: measurement.pitch,
      yaw: measurement.yaw,
      timestamp: measurement.timestamp,
      sensorTimestampMs: measurement.sensorTimestampMs
    };
  }

  function getTelemetry() {
    const sample = state.imuData;
    return state.status === 'connected' && sample && performance.now() - sample.receivedAt < 500
      ? sample : null;
  }

  return {
    subscribe,
    onSample(fn) {
      sampleListeners.add(fn);
      return () => sampleListeners.delete(fn);
    },
    tareSample: filter.tare,
    saveCalibration: filter.saveCalibration,
    getState,
    getLatestOrientation,
    getTelemetry,
    getOrientation: () => getTelemetry()?.quaternion ?? null,
    connect,
    disconnect,
    toggleConnection,
    calibrate,
    resetCalibration,
    isCalibrated: () => filter.isCalibrated()
  };
}
