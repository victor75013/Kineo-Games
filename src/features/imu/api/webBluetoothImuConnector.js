// Service UUID and optional services from feature/imu-bluetooh.
const IMU_SERVICE_UUID = '19b10000-e8f2-537e-4f6c-d104768a1214';
const OPTIONAL_SERVICES = [IMU_SERVICE_UUID, 0x1800, 0x1801, 0x180a, 0x180f, 0x1812, 0x1816, 0x1820, 0x1843];
const motionUuids = [2, 1, 3].map(id => IMU_SERVICE_UUID.replace('0000-', `000${id}-`));
const supportsNotifications = ({ properties }) => properties.notify || properties.indicate;

async function* findMotionCharacteristics(server) {
  let preferred;
  try {
    preferred = await server.getPrimaryService(IMU_SERVICE_UUID);
  } catch (error) {
    if (error.name !== 'NotFoundError' && error.name !== 'SecurityError') throw error;
  }

  const serviceCharacteristics = async service => {
    const items = await service.getCharacteristics();
    return items.filter(({ uuid, properties }) => {
      if (!properties.read && !properties.notify && !properties.indicate) return false;
      // Discard standard GATT metadata and the IMU's control and firmware channels.
      if (uuid.endsWith('-0000-1000-8000-00805f9b34fb')) return false;
      return !uuid.endsWith(IMU_SERVICE_UUID.slice(8)) || motionUuids.includes(uuid);
    }).sort((a, b) => {
      const priority = item => {
        const index = motionUuids.indexOf(item.uuid);
        return (supportsNotifications(item) ? 0 : motionUuids.length + 1) + (index < 0 ? motionUuids.length : index);
      };
      return priority(a) - priority(b);
    });
  };

  if (preferred) yield* await serviceCharacteristics(preferred);
  for (const service of await server.getPrimaryServices()) {
    if (service.uuid !== preferred?.uuid) yield* await serviceCharacteristics(service);
  }
}

export async function connectBluetoothImu(bluetooth, { onData, onProgress, onDisconnected }) {
  onProgress('Choisis le capteur dans le sélecteur Bluetooth.');
  let device;
  try {
    // The chooser must open while the button click still grants user activation.
    device = await bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: OPTIONAL_SERVICES });
  } catch (error) {
    if (error.name === 'NotFoundError') return null;
    throw error;
  }

  let activeCharacteristic;
  let readTimer;
  let closed = false;
  let ready = false;

  function emit(characteristic, view, type) {
    if (closed || !view?.byteLength) return;
    const bytes = Array.from(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
    onData({ uuid: characteristic.uuid, bytes, type });
  }

  function receive(event) {
    emit(event.target, event.target.value, 'notification');
  }

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(readTimer);
    activeCharacteristic?.removeEventListener('characteristicvaluechanged', receive);
    device.removeEventListener('gattserverdisconnected', disconnected);
    if (device.gatt?.connected) device.gatt.disconnect();
  }

  function disconnected() {
    close();
    if (ready) onDisconnected();
  }

  async function poll(characteristic, view) {
    try {
      emit(characteristic, view ?? await characteristic.readValue(), 'read');
    } catch {
      // Another read can succeed after a temporary GATT failure.
    }
    if (!closed && device.gatt.connected) {
      readTimer = setTimeout(() => void poll(characteristic), 100);
    } else if (!closed) {
      disconnected();
    }
  }

  device.addEventListener('gattserverdisconnected', disconnected);
  try {
    onProgress('Connexion au capteur et recherche du service de mouvement…');
    const server = await device.gatt.connect();
    let firstValue;
    for await (const characteristic of findMotionCharacteristics(server)) {
      if (supportsNotifications(characteristic)) {
        characteristic.addEventListener('characteristicvaluechanged', receive);
        try {
          await characteristic.startNotifications();
          activeCharacteristic = characteristic;
          break;
        } catch {
          characteristic.removeEventListener('characteristicvaluechanged', receive);
        }
      }

      if (characteristic.properties.read) {
        try {
          firstValue = await characteristic.readValue();
          activeCharacteristic = characteristic;
          break;
        } catch {
          // Try the next characteristic if the peripheral refuses this read.
        }
      }
    }

    if (closed || !server.connected) throw new Error('La connexion Bluetooth au capteur a été interrompue.');
    if (!activeCharacteristic) throw new Error('Ce périphérique n’expose aucun flux IMU lisible.');
    ready = true;
    if (firstValue) void poll(activeCharacteristic, firstValue);
    else if (activeCharacteristic.properties.read) {
      void activeCharacteristic.readValue().then(view => emit(activeCharacteristic, view, 'read')).catch(() => {});
    }
    return { name: device.name || 'Capteur IMU', close };
  } catch (error) {
    close();
    throw error;
  }
}
