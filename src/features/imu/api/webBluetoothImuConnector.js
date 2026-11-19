const BLE_OPTIONAL_SERVICES = [
  0x1800,
  0x1801,
  0x180a,
  0x180f,
  0x1812,
  0x1816,
  0x1820,
  0x1843
];
const IMU_SERVICE_UUID = '19b10000-e8f2-537e-4f6c-d104768a1214';

const IMU_NAME_HINTS = ['imu', 'motion', 'sensor', 'gyro', 'accel', 'mpu', 'bno', 'lsm'];
const SCAN_DURATION_MS = 6000;
const SCAN_TICK_MS = 300;

function wait(durationMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, durationMs);
  });
}

function toPercent(value) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function report(onProgress, payload) {
  if (typeof onProgress === 'function') {
    onProgress(payload);
  }
}

function normalizeName(name) {
  return (name || '').trim().toLowerCase();
}

function looksLikeImu(name) {
  const normalized = normalizeName(name);
  return IMU_NAME_HINTS.some((hint) => normalized.includes(hint));
}

function buildRequestOptions(candidates) {
  const knownServiceSet = new Set();
  const namePrefixSet = new Set();

  candidates.forEach((candidate) => {
    candidate.uuids.forEach((uuid) => knownServiceSet.add(uuid));

    if (candidate.name) {
      const rawPrefix = candidate.name.slice(0, 6).trim();
      if (rawPrefix.length >= 3) {
        namePrefixSet.add(rawPrefix);
      }
    }
  });

  const knownServices = Array.from(knownServiceSet).slice(0, 6);
  const namePrefixes = Array.from(namePrefixSet).slice(0, 6);
  const filters = [];

  knownServices.forEach((serviceUuid) => {
    filters.push({ services: [serviceUuid] });
  });

  namePrefixes.forEach((namePrefix) => {
    filters.push({ namePrefix });
  });

  if (filters.length === 0) {
    return {
      acceptAllDevices: true,
      optionalServices: BLE_OPTIONAL_SERVICES
    };
  }

  return {
    filters,
    optionalServices: [...BLE_OPTIONAL_SERVICES, ...knownServices]
  };
}

async function runLeScan(onProgress) {
  if (!('requestLEScan' in navigator.bluetooth)) {
    report(onProgress, {
      progress: 20,
      message: 'Scan passif indisponible, bascule vers le selecteur systeme',
      log: true
    });

    return {
      method: 'chooser-only',
      candidates: []
    };
  }

  let scan = null;
  const candidates = new Map();
  const totalTicks = Math.ceil(SCAN_DURATION_MS / SCAN_TICK_MS);
  let currentTick = 0;

  const onAdvertisement = (event) => {
    const key = event.device.id;
    const name = event.device.name || '';
    const uuids = Array.isArray(event.uuids) ? event.uuids : [];

    candidates.set(key, {
      id: event.device.id,
      name,
      uuids,
      rssi: typeof event.rssi === 'number' ? event.rssi : -999,
      isImuLike: looksLikeImu(name)
    });

    report(onProgress, {
      progress: 24,
      message: `Detection BLE: ${candidates.size} appareil(s)`,
      log: false
    });
  };

  try {
    navigator.bluetooth.addEventListener('advertisementreceived', onAdvertisement);
    scan = await navigator.bluetooth.requestLEScan({
      acceptAllAdvertisements: true,
      keepRepeatedDevices: false
    });

    report(onProgress, {
      progress: 22,
      message: 'Scan BLE actif lance',
      log: true
    });

    while (currentTick < totalTicks) {
      currentTick += 1;
      const sweepProgress = 22 + (currentTick / totalTicks) * 26;

      report(onProgress, {
        progress: sweepProgress,
        message: `Analyse environnement BLE ${currentTick}/${totalTicks}`,
        log: currentTick === 1 || currentTick === totalTicks
      });

      await wait(SCAN_TICK_MS);
    }
  } catch (error) {
    report(onProgress, {
      progress: 48,
      message: 'Scan BLE actif non autorise ou non disponible',
      log: true
    });

    return {
      method: 'chooser-only',
      candidates: []
    };
  } finally {
    scan?.stop();
    navigator.bluetooth.removeEventListener('advertisementreceived', onAdvertisement);
  }

  const sortedCandidates = Array.from(candidates.values()).sort((left, right) => {
    if (left.isImuLike !== right.isImuLike) {
      return Number(right.isImuLike) - Number(left.isImuLike);
    }

    return right.rssi - left.rssi;
  });

  report(onProgress, {
    progress: 50,
    message: `Scan termine: ${sortedCandidates.length} appareil(s) detecte(s)`,
    log: true
  });

  return {
    method: 'le-scan',
    candidates: sortedCandidates
  };
}

export function createWebBluetoothImuConnector() {
  let device = null;
  let server = null;
  let activeCharacteristics = [];
  let dataCallback = null;
  let notificationCleanups = [];

  function isSupported() {
    return typeof navigator !== 'undefined' && !!navigator.bluetooth;
  }

  function resetRuntimeState() {
    notificationCleanups.forEach((cleanup) => cleanup());
    notificationCleanups = [];
    activeCharacteristics = [];
    server = null;
    dataCallback = null;
  }

  function emitData(characteristic, dataView, type) {
    if (!dataCallback || !dataView) {
      return;
    }

    const bytes = Array.from(new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength));

    dataCallback({
      uuid: characteristic.uuid,
      type,
      bytes,
      hex: bytes.map((byte) => byte.toString(16).padStart(2, '0')).join(' '),
      timestamp: Date.now()
    });
  }

  async function resolveImuService(gattServer, onProgress) {
    try {
      report(onProgress, {
        progress: 84,
        message: 'Recherche du service IMU cible',
        log: true
      });

      return await gattServer.getPrimaryService(IMU_SERVICE_UUID);
    } catch {
      report(onProgress, {
        progress: 86,
        message: 'Service IMU cible absent, exploration complete des services',
        log: true
      });
    }

    const services = await gattServer.getPrimaryServices();
    let fallbackService = null;

    for (const service of services) {
      const characteristics = await service.getCharacteristics();
      const hasDataCharacteristic = characteristics.some((characteristic) => {
        const properties = characteristic.properties;
        return properties.notify || properties.indicate || properties.read;
      });

      if (hasDataCharacteristic) {
        fallbackService = service;
        break;
      }
    }

    if (!fallbackService) {
      throw new Error('Aucun service compatible READ/NOTIFY trouve');
    }

    return fallbackService;
  }

  async function configureCharacteristics(characteristics, onProgress) {
    const discovered = [];

    for (const characteristic of characteristics) {
      const properties = characteristic.properties;
      const descriptor = {
        uuid: characteristic.uuid,
        read: !!properties.read,
        notify: !!properties.notify,
        indicate: !!properties.indicate,
        write: !!properties.write
      };

      discovered.push(descriptor);

      report(onProgress, {
        progress: 90,
        message: `Caracteristique: ${descriptor.uuid}`,
        log: true
      });

      if (descriptor.notify || descriptor.indicate) {
        await characteristic.startNotifications();

        const listener = (event) => {
          const target = event.target;
          emitData(characteristic, target?.value, 'notification');
        };

        characteristic.addEventListener('characteristicvaluechanged', listener);

        notificationCleanups.push(() => {
          characteristic.removeEventListener('characteristicvaluechanged', listener);
          characteristic.stopNotifications().catch(() => {});
        });

        report(onProgress, {
          progress: 93,
          message: `Notifications activees: ${descriptor.uuid}`,
          log: true
        });
      }

      if (descriptor.read) {
        try {
          const value = await characteristic.readValue();
          emitData(characteristic, value, 'read');
        } catch (error) {
          report(onProgress, {
            progress: 95,
            message: `Lecture impossible: ${descriptor.uuid} (${error instanceof Error ? error.message : 'erreur'})`,
            log: true
          });
        }
      }
    }

    return discovered;
  }

  async function connect({ onProgress, onData } = {}) {
    report(onProgress, {
      progress: 8,
      message: 'Verification Web Bluetooth',
      log: true
    });

    if (!isSupported()) {
      throw new Error('Web Bluetooth non disponible');
    }

    dataCallback = typeof onData === 'function' ? onData : null;
    resetRuntimeState();
    dataCallback = typeof onData === 'function' ? onData : null;

    const scanResult = await runLeScan(onProgress);
    const primaryRequest = buildRequestOptions(scanResult.candidates);
    const optionalServices = new Set(primaryRequest.optionalServices || []);
    optionalServices.add(IMU_SERVICE_UUID);
    primaryRequest.optionalServices = Array.from(optionalServices);

    report(onProgress, {
      progress: 58,
      message: 'Ouverture du selecteur systeme BLE',
      log: true
    });

    let requestedDevice;

    try {
      requestedDevice = await navigator.bluetooth.requestDevice(primaryRequest);
    } catch (error) {
      const shouldFallback = primaryRequest.filters && error?.name === 'NotFoundError';

      if (!shouldFallback) {
        throw error;
      }

      report(onProgress, {
        progress: 62,
        message: 'Aucun resultat filtre, reprise en scan universel',
        log: true
      });

      requestedDevice = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: BLE_OPTIONAL_SERVICES
      });
    }

    report(onProgress, {
      progress: 74,
      message: 'Connexion GATT en cours',
      log: true
    });

    const gattServer = await requestedDevice.gatt.connect();
    server = gattServer;

    report(onProgress, {
      progress: 88,
      message: 'Decouverte des services BLE',
      log: true
    });

    const imuService = await resolveImuService(gattServer, onProgress);
    const characteristics = await imuService.getCharacteristics();
    activeCharacteristics = characteristics;
    const discoveredCharacteristics = await configureCharacteristics(characteristics, onProgress);
    const services = await gattServer.getPrimaryServices();

    requestedDevice.addEventListener('gattserverdisconnected', () => {
      resetRuntimeState();
    });

    report(onProgress, {
      progress: 100,
      message: `Connexion etablie (${services.length} service(s), ${discoveredCharacteristics.length} caracteristique(s))`,
      log: true
    });

    device = requestedDevice;

    return {
      id: requestedDevice.id,
      name: requestedDevice.name || 'IMU BLE',
      scanMethod: scanResult.method,
      candidatesCount: scanResult.candidates.length,
      servicesCount: services.length,
      serviceUuid: imuService.uuid,
      characteristics: discoveredCharacteristics
    };
  }

  function disconnect() {
    if (!device) {
      return;
    }

    resetRuntimeState();

    if (device.gatt?.connected) {
      device.gatt.disconnect();
    }

    device = null;
  }

  function onDisconnected(callback) {
    if (!device) {
      return () => {};
    }

    const handler = () => callback();
    device.addEventListener('gattserverdisconnected', handler);

    return () => {
      device.removeEventListener('gattserverdisconnected', handler);
    };
  }

  return {
    isSupported,
    connect,
    disconnect,
    onDisconnected
  };
}