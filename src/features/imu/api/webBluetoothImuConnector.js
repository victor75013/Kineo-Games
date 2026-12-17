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
const IMU_DATA_CHARACTERISTIC_UUIDS = new Set([
  '19b10001-e8f2-537e-4f6c-d104768a1214',
  '19b10002-e8f2-537e-4f6c-d104768a1214',
  '19b10003-e8f2-537e-4f6c-d104768a1214',
  '19b10004-e8f2-537e-4f6c-d104768a1214',
  '19b10008-e8f2-537e-4f6c-d104768a1214'
]);
const ALL_OPTIONAL_SERVICES = [...BLE_OPTIONAL_SERVICES, IMU_SERVICE_UUID];

const IMU_NAME_HINTS = ['bibou', 'kineo', 'imu', 'motion', 'sensor', 'gyro', 'accel', 'mpu', 'bno', 'lsm'];

function report(onProgress, payload) {
  if (typeof onProgress === 'function') {
    onProgress(payload);
  }
}

function buildPrimaryRequestOptions() {
  const namePrefixes = IMU_NAME_HINTS.flatMap(hint => [
    hint.toUpperCase(),
    hint[0].toUpperCase() + hint.slice(1),
    hint
  ]);
  return {
    filters: [
      { services: [IMU_SERVICE_UUID] },
      { namePrefix: 'Nano 33 BLE' },
      ...namePrefixes.map(namePrefix => ({ namePrefix }))
    ],
    optionalServices: ALL_OPTIONAL_SERVICES
  };
}

export class DeviceSelectionCancelled extends Error {}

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
    const characteristicsDebug = characteristics.map((characteristic) => ({
      uuid: characteristic.uuid,
      read: !!characteristic.properties.read,
      notify: !!characteristic.properties.notify,
      indicate: !!characteristic.properties.indicate,
      write: !!characteristic.properties.write
    }));

    for (const characteristicDebug of characteristicsDebug) {
      report(onProgress, {
        progress: 90,
        message: `Découverte: ${characteristicDebug.uuid} read=${characteristicDebug.read} notify=${characteristicDebug.notify} indicate=${characteristicDebug.indicate}`,
        log: true
      });
    }

    const knownImuCharacteristics = characteristics.filter((characteristic) =>
      IMU_DATA_CHARACTERISTIC_UUIDS.has(characteristic.uuid.toLowerCase())
    );
    const targetCharacteristics = knownImuCharacteristics.length > 0 ? knownImuCharacteristics : characteristics;

    for (const characteristic of targetCharacteristics) {
      const properties = characteristic.properties;
      const descriptor = {
        uuid: characteristic.uuid,
        read: !!properties.read,
        notify: !!properties.notify,
        indicate: !!properties.indicate,
        write: !!properties.write,
        subscription: 'not-attempted',
        subscriptionErrorName: null,
        subscriptionErrorMessage: null,
        notificationActive: false
      };

      discovered.push(descriptor);

      report(onProgress, {
        progress: 90,
        message: `Caracteristique: ${descriptor.uuid}`,
        log: true
      });

      if (descriptor.notify || descriptor.indicate) {
        try {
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

          descriptor.notificationActive = true;
          descriptor.subscription = 'subscribed';

          report(onProgress, {
            progress: 93,
            message: `Notifications activees: ${descriptor.uuid}`,
            log: true
          });
        } catch (error) {
          descriptor.notificationActive = false;
          descriptor.subscription = 'subscription-error';
          descriptor.subscriptionErrorName = error instanceof Error ? error.name : 'UnknownError';
          descriptor.subscriptionErrorMessage = error instanceof Error ? error.message : String(error);
          report(onProgress, {
            progress: 93,
            message: `Notifications indisponibles: ${descriptor.uuid} name=${descriptor.subscriptionErrorName} message=${descriptor.subscriptionErrorMessage}`,
            log: true
          });
        }
      } else {
        descriptor.subscription = 'unsupported';
        report(onProgress, {
          progress: 93,
          message: `Caractéristique sans Notify/Indicate: ${descriptor.uuid} read=${descriptor.read}`,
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

  let manualDisconnect = false;

  async function connect({ onProgress, onData } = {}) {
    manualDisconnect = false;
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

    const request = buildPrimaryRequestOptions();

    report(onProgress, {
      progress: 40,
      message: 'Ouverture du selecteur systeme BLE',
      log: true
    });

    let requestedDevice;

    try {
      requestedDevice = await navigator.bluetooth.requestDevice(request);
    } catch (error) {
      // Chromium also uses NotFoundError for adapter and scan permission failures.
      if (error?.name === 'NotFoundError' && /user cancelled the requestDevice\(\) chooser/i.test(error.message)) {
        throw new DeviceSelectionCancelled('Sélection annulée');
      }
      throw error;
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
    report(onProgress, {
      progress: 88,
      message: `Service découvert: ${imuService.uuid}`,
      log: true
    });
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
      scanMethod: 'request-device',
      candidatesCount: 1,
      servicesCount: services.length,
      serviceUuid: imuService.uuid,
      characteristics: discoveredCharacteristics
    };
  }

  async function reconnect() {
    if (!device || manualDisconnect) return false;
    try {
      const gattServer = device.gatt.connected ? device.gatt : await device.gatt.connect();
      server = gattServer;
      const imuService = await resolveImuService(gattServer, () => {});
      const characteristics = await imuService.getCharacteristics();
      activeCharacteristics = characteristics;
      await configureCharacteristics(characteristics, () => {});
      return true;
    } catch {
      return false;
    }
  }

  function disconnect() {
    manualDisconnect = true;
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
    reconnect,
    disconnect,
    onDisconnected
  };
}
