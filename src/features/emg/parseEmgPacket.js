export const EMG_DATA_CHAR_UUID = '19b10009-e8f2-537e-4f6c-d104768a1214';

export function parseEmgPacket(bytes) {
  if (bytes?.length !== 20) return undefined;
  const view = new DataView(Uint8Array.from(bytes).buffer);
  const values = Array.from({ length: 8 }, (_, index) => view.getUint16(4 + index * 2, true));
  if (values.some(value => value > 4095)) return undefined;
  return { timestampMs: view.getUint32(0, true), values };
}
