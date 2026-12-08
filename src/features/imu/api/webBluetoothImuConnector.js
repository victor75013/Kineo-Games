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

function report(onProgress, payload) {
  if (typeof onProgress === 'function') {
    onProgress(payload);
  }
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

    resetRuntimeState();
    dataCallback = typeof onData === 'function' ? onData : null;

    report(onProgress, {
      progress: 58,
      message: 'Recherche des p?riph?riques BLE dans le s?lecteur du navigateur',
      log: true
    });

    const requestedDevice = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [IMU_SERVICE_UUID, ...BLE_OPTIONAL_SERVICES]
    });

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
      scanMethod: 'chooser-only',
      candidatesCount: 1,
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