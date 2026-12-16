const calibrationWindow = 450;

export function createEmgConnection(serial = navigator.serial) {
  const stateListeners = new Set();
  const sampleListeners = new Set();
  let state = 'idle';
  let reader;
  let samples = [];

  function setState(next) {
    state = next;
    for (const listener of stateListeners) listener(state);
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
        for (const line of lines) {
          const match = line.match(/(?:^|\s)EMG:([0-9]+(?:\.[0-9]+)?)(?=\s|$)/);
          if (!match) continue;
          const emg = Number(match[1]);
          if (emg > 4095) continue;
          const sample = { emg, receivedAt };
          samples.push(sample);
          for (const listener of sampleListeners) listener(sample);
        }
        let expired = 0;
        while (expired < samples.length && receivedAt - samples[expired].receivedAt > calibrationWindow) expired++;
        if (expired) samples.splice(0, expired);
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
    connect,
    disconnect() {
      if (state !== 'connected') return;
      setState('disconnecting');
      reader.cancel().catch(() => {});
    },
    isConnected: () => state === 'connected',
    isSupported: Boolean(serial),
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
      if (!calibration) return latest;
      let peak = 0;
      let count = 0;
      let firstTime;
      for (const { emg, receivedAt } of samples) {
        if (now - receivedAt > calibrationWindow) continue;
        firstTime ??= receivedAt;
        count++;
        peak = Math.max(peak, emg);
      }
      if (count < 4 || latest.receivedAt - firstTime < 300) return undefined;
      return { peak };
    }
  };
}
