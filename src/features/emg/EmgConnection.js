import { EMG_DATA_CHAR_UUID, parseEmgPacket } from './parseEmgPacket.js';

const calibrationWindow = 450;

export function createEmgConnection(serial = globalThis.navigator?.serial, nano) {
  const stateListeners = new Set();
  const sampleListeners = new Set();
  let state = 'idle';
  let reader;
  let samples = [];
  let packetTimestamp;

  function setState(next) {
    if (state === next) return;
    state = next;
    if (state !== 'connected') {
      samples = [];
      packetTimestamp = undefined;
    }
    for (const listener of stateListeners) listener(state);
  }

  function addSamples(values, receivedAt, interval = 0) {
    const oldest = receivedAt - calibrationWindow;
    let expired = 0;
    while (expired < samples.length && samples[expired].receivedAt < oldest) expired++;
    if (expired) samples.splice(0, expired);
    const previousTime = samples.at(-1)?.receivedAt ?? -Infinity;
    for (const [index, emg] of values.entries()) {
      const sample = { emg, receivedAt: Math.max(previousTime, receivedAt - (values.length - 1 - index) * interval) };
      samples.push(sample);
      for (const listener of sampleListeners) listener(sample);
    }
  }

  if (nano) {
    nano.subscribe(({ status, characteristics }) => {
      if (status === 'connected') {
        const emg = characteristics.find(({ uuid }) => uuid.toLowerCase() === EMG_DATA_CHAR_UUID);
        setState(emg?.notificationActive ? 'connected' : 'emg-unavailable');
      } else if (status === 'error') setState('unavailable');
      else if (status === 'idle' && state === 'connected') setState('disconnected');
      else setState(status);
    });
    nano.onEmgPacket(bytes => {
      if (state !== 'connected') return;
      const packet = parseEmgPacket(bytes);
      if (!packet) return;
      if (packetTimestamp !== undefined) {
        const elapsedMs = (packet.timestampMs - packetTimestamp) >>> 0;
        if (elapsedMs === 0 || elapsedMs >= 0x80000000) return;
      }
      packetTimestamp = packet.timestampMs;
      addSamples(packet.values, performance.now(), 2);
    });
  }

  async function connect() {
    if (!serial || state === 'connecting' || reader) return;
    setState('connecting');
    let port;
    let opened = false;
    let result = 'disconnected';
    try {
      port = await serial.requestPort();
      await port.open({ baudRate: 115200 });
      opened = true;
      reader = port.readable.getReader();
      setState('connected');

      const decoder = new TextDecoder();
      let pending = '';
      while (state === 'connected') {
        const { value, done } = await reader.read();
        if (done || state !== 'connected') break;
        const lines = (pending + decoder.decode(value, { stream: true })).split('\n');
        pending = lines.pop().slice(-256);
        const receivedAt = performance.now();
        const values = [];
        for (const line of lines) {
          const match = line.match(/(?:^|\s)EMG:([0-9]+(?:\.[0-9]+)?)(?=\s|$)/);
          if (!match) continue;
          const emg = Number(match[1]);
          if (emg > 4095) continue;
          values.push(emg);
        }
        addSamples(values, receivedAt);
      }
    } catch (error) {
      if (state !== 'disconnecting') {
        result = error.name === 'NotFoundError' ? 'cancelled' : opened ? 'interrupted' : 'unavailable';
      }
    } finally {
      reader?.releaseLock();
      if (opened) await port.close().catch(() => {});
      reader = undefined;
      samples = [];
      setState(result);
    }
  }

  return {
    connect: nano?.connect ?? connect,
    disconnect() {
      if (nano) return nano.disconnect();
      if (state !== 'connected') return;
      setState('disconnecting');
      reader.cancel().catch(() => {});
    },
    isConnected: () => state === 'connected',
    isSupported: nano ? nano.getState().isSupported : Boolean(serial),
    transport: nano ? 'bluetooth' : 'serial',
    subscribe(listener) {
      stateListeners.add(listener);
      listener(state);
    },
    onSample(listener) {
      sampleListeners.add(listener);
    },
    getSignal(now = performance.now(), { calibration = false } = {}) {
      const latest = samples.at(-1);
      if (state !== 'connected' || !latest || now - latest.receivedAt > 100) return undefined;
      if (!calibration && !nano) return latest;
      // BLE carries the waveform. Use a short peak for the coaching threshold.
      const windowMs = calibration ? calibrationWindow : 100;
      let peak = 0;
      let count = 0;
      let firstTime;
      for (const { emg, receivedAt } of samples) {
        if (now - receivedAt > windowMs) continue;
        firstTime ??= receivedAt;
        count++;
        peak = Math.max(peak, emg);
      }
      if (!calibration) return { ...latest, emg: peak };
      if (count < 4 || latest.receivedAt - firstTime < 300) return undefined;
      return { peak };
    }
  };
}
