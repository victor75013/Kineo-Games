const ARDUINO_NANO_33_BLE = { usbVendorId: 0x2341, usbProductId: 0x805a };
const encoder = new TextEncoder();
const transientErrors = new Set(['BufferOverrunError', 'BreakError', 'FramingError', 'ParityError']);

function parseLine(line) {
  const fields = Object.fromEntries(
    Array.from(line.matchAll(/\b(Temps_ms|[AG][XYZ]):\s*([^\s]+)/g), ([, key, value]) => [key, Number(value)])
  );
  const { Temps_ms: timestamp, AX: ax, AY: ay, AZ: az, GX: gx, GY: gy, GZ: gz } = fields;
  if (![timestamp, ax, ay, az, gx, gy, gz].every(Number.isFinite)) return null;
  return { sourceType: 'serial', format: 'serial-6axis', timestamp, rawAx: ax, ax, ay, az, gx, gy, gz };
}

async function write(port, command) {
  const writer = port.writable.getWriter();
  try {
    await writer.write(encoder.encode(command));
  } finally {
    writer.releaseLock();
  }
}

export async function connectSerialImu(serial) {
  const port = await serial.requestPort({ filters: [ARDUINO_NANO_33_BLE] });
  await port.open({ baudRate: 115200, bufferSize: 16384 });
  try {
    await port.setSignals({ dataTerminalReady: true });
    await write(port, 's');
  } catch (error) {
    await port.close().catch(() => {});
    throw error;
  }

  let reader;
  let reading;
  let closing = false;

  async function readMeasurements(onSample) {
    while (!closing && port.readable) {
      const stream = port.readable;
      reader = stream.getReader();
      const decoder = new TextDecoder();
      let rest = '';
      try {
        while (!closing) {
          const { value, done } = await reader.read();
          if (done || closing) return;
          const lines = (rest + decoder.decode(value, { stream: true })).split('\n');
          rest = lines.pop().slice(-1024);
          for (const line of lines) {
            const sample = parseLine(line);
            if (sample) onSample(sample);
          }
        }
      } catch (error) {
        if (!transientErrors.has(error.name) || port.readable === stream) throw error;
      } finally {
        reader.releaseLock();
        reader = null;
      }
    }
  }

  return {
    read(onSample) {
      reading = readMeasurements(onSample);
      return reading;
    },
    async restart() {
      await write(port, 'a');
      await new Promise(resolve => setTimeout(resolve, 250));
      if (!closing) await write(port, 's');
    },
    async close() {
      closing = true;
      if (port.writable) await write(port, 'a').catch(() => {});
      if (reader) await reader.cancel().catch(() => {});
      await reading?.catch(() => {});
      await port.close().catch(() => {});
    }
  };
}
