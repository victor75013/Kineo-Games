/**
 * Utilitaires Buffer/ArrayBuffer/DataView
 * Helpers purs pour manipulation données binaires BLE
 */

// ============================================================================
// Conversion
// ============================================================================

/** Convertit ArrayBuffer vers Uint8Array (sans copie si possible) */
export function toUint8Array(buffer: ArrayBuffer | ArrayBufferView): Uint8Array {
  if (buffer instanceof Uint8Array) return buffer;
  if (buffer instanceof ArrayBuffer) return new Uint8Array(buffer);
  return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
}

/** Convertit vers ArrayBuffer (copie si nécessaire) */
export function toArrayBuffer(source: ArrayBuffer | ArrayBufferView | readonly number[]): ArrayBuffer {
  if (source instanceof ArrayBuffer) return source;
  if (ArrayBuffer.isView(source)) {
    const buffer = source.buffer;
    // Handle both ArrayBuffer and SharedArrayBuffer - always return ArrayBuffer
    if (buffer instanceof ArrayBuffer) {
      return buffer.slice(source.byteOffset, source.byteOffset + source.byteLength);
    }
    // For SharedArrayBuffer, copy to a new ArrayBuffer
    const view = new Uint8Array(buffer, source.byteOffset, source.byteLength);
    const copy = new Uint8Array(view.length);
    copy.set(view);
    return copy.buffer;
  }
  return Uint8Array.from(source).buffer;
}

/** Convertit vers DataView */
export function toDataView(source: ArrayBuffer | ArrayBufferView | readonly number[]): DataView {
  const buffer = toArrayBuffer(source);
  return new DataView(buffer);
}

/** Crée DataView depuis bytes avec offset/length */
export function createDataView(bytes: readonly number[], byteOffset = 0, byteLength?: number): DataView {
  const arr = Uint8Array.from(bytes);
  return new DataView(arr.buffer, arr.byteOffset + byteOffset, byteLength ?? arr.length - byteOffset);
}

// ============================================================================
// Lecture Typée (Little/Big Endian)
// ============================================================================

export interface ReadOptions {
  /** Little-endian (défaut: true pour BLE) */
  littleEndian?: boolean;
  /** Offset en octets */
  offset?: number;
}

/** Lit Int8 */
export function readInt8(view: DataView, options: ReadOptions = {}): number {
  return view.getInt8(options.offset ?? 0);
}

/** Lit Uint8 */
export function readUint8(view: DataView, options: ReadOptions = {}): number {
  return view.getUint8(options.offset ?? 0);
}

/** Lit Int16 */
export function readInt16(view: DataView, options: ReadOptions = {}): number {
  return view.getInt16(options.offset ?? 0, options.littleEndian ?? true);
}

/** Lit Uint16 */
export function readUint16(view: DataView, options: ReadOptions = {}): number {
  return view.getUint16(options.offset ?? 0, options.littleEndian ?? true);
}

/** Lit Int32 */
export function readInt32(view: DataView, options: ReadOptions = {}): number {
  return view.getInt32(options.offset ?? 0, options.littleEndian ?? true);
}

/** Lit Uint32 */
export function readUint32(view: DataView, options: ReadOptions = {}): number {
  return view.getUint32(options.offset ?? 0, options.littleEndian ?? true);
}

/** Lit Float32 */
export function readFloat32(view: DataView, options: ReadOptions = {}): number {
  return view.getFloat32(options.offset ?? 0, options.littleEndian ?? true);
}

/** Lit Float64 */
export function readFloat64(view: DataView, options: ReadOptions = {}): number {
  return view.getFloat64(options.offset ?? 0, options.littleEndian ?? true);
}

// ============================================================================
// Lecture Multiple (Struct-like)
// ============================================================================

/** Description d'un champ pour lecture structurée */
export interface FieldDescriptor<T> {
  name: string;
  read: (view: DataView, offset: number, littleEndian: boolean) => T;
  size: number;
}

/** Définit un champ Int16 */
export function int16Field(name: string): FieldDescriptor<number> {
  return { name, read: (v, o, le) => v.getInt16(o, le), size: 2 };
}

/** Définit un champ Uint16 */
export function uint16Field(name: string): FieldDescriptor<number> {
  return { name, read: (v, o, le) => v.getUint16(o, le), size: 2 };
}

/** Définit un champ Int32 */
export function int32Field(name: string): FieldDescriptor<number> {
  return { name, read: (v, o, le) => v.getInt32(o, le), size: 4 };
}

/** Définit un champ Float32 */
export function float32Field(name: string): FieldDescriptor<number> {
  return { name, read: (v, o, le) => v.getFloat32(o, le), size: 4 };
}

/** Lit plusieurs champs structurés */
export function readStruct<T extends Record<string, unknown>>(
  view: DataView,
  fields: readonly FieldDescriptor<unknown>[],
  options: { littleEndian?: boolean; offset?: number } = {}
): T {
  const le = options.littleEndian ?? true;
  let offset = options.offset ?? 0;
  const result = {} as T;

  for (const field of fields) {
    (result as Record<string, unknown>)[field.name] = field.read(view, offset, le);
    offset += field.size;
  }

  return result;
}

// ============================================================================
// Écriture
// ============================================================================

/** Écrit Int16 */
export function writeInt16(view: DataView, value: number, offset: number, littleEndian = true): void {
  view.setInt16(offset, value, littleEndian);
}

/** Écrit Uint16 */
export function writeUint16(view: DataView, value: number, offset: number, littleEndian = true): void {
  view.setUint16(offset, value, littleEndian);
}

/** Écrit Float32 */
export function writeFloat32(view: DataView, value: number, offset: number, littleEndian = true): void {
  view.setFloat32(offset, value, littleEndian);
}

// ============================================================================
// Utilitaires Hex / Debug
// ============================================================================

/** Convertit bytes vers string hex (ex: "0a ff 12") */
export function bytesToHex(bytes: readonly number[] | Uint8Array, separator = ' '): string {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join(separator);
}

/** Convertit string hex vers Uint8Array */
export function hexToBytes(hex: string): Uint8Array {
  const cleaned = hex.replace(/[\s:]/g, '');
  if (cleaned.length % 2 !== 0) throw new Error('Invalid hex string length');
  const bytes = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < cleaned.length; i += 2) {
    bytes[i / 2] = parseInt(cleaned.slice(i, i + 2), 16);
  }
  return bytes;
}

/** Convertit DataView vers hex string */
export function dataViewToHex(view: DataView, separator = ' '): string {
  const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  return bytesToHex(bytes, separator);
}

/** Dump lisible pour debug */
export function dumpDataView(view: DataView, label = 'DataView'): string {
  const lines = [
    `${label} { byteLength: ${view.byteLength}, byteOffset: ${view.byteOffset} }`,
    `  Hex: ${dataViewToHex(view)}`,
    `  Int8:  [${Array.from({ length: view.byteLength }, (_, i) => view.getInt8(i)).join(', ')}]`,
    `  Uint8: [${Array.from({ length: view.byteLength }, (_, i) => view.getUint8(i)).join(', ')}]`
  ];
  return lines.join('\n');
}

// ============================================================================
// Validation Données IMU
// ============================================================================

/** Vérifie si les bytes semblent être du texte ASCII */
export function isLikelyASCII(bytes: readonly number[]): boolean {
  return bytes.every(b => (b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9 || b === 0);
}

/** Vérifie plausibilité accéléromètre (en g) */
export function isPlausibleAcceleration(ax: number, ay: number, az: number, gravity = 9.80665): boolean {
  const norm = Math.hypot(ax, ay, az);
  // En g: entre 0.1g et 50g (couvre statique + dynamique)
  return norm > 0.1 && norm < 50;
}

/** Vérifie plausibilité gyroscope (en deg/s) */
export function isPlausibleGyro(gx: number, gy: number, gz: number, maxDegPerSec = 2000): boolean {
  return Math.abs(gx) <= maxDegPerSec && Math.abs(gy) <= maxDegPerSec && Math.abs(gz) <= maxDegPerSec;
}

/** Vérifie quaternion normalisé */
export function isNormalizedQuaternion(w: number, x: number, y: number, z: number, tolerance = 0.01): boolean {
  const norm = Math.hypot(w, x, y, z);
  return Math.abs(norm - 1.0) < tolerance;
}

/** Détecte endianness probable pour Int16 (test gravité ~1g) */
export function detectInt16Endianness(ax: number, ay: number, az: number, scale: number): 'le' | 'be' {
  const normLE = Math.hypot(ax, ay, az);
  // Test big-endian en inversant les octets
  // Note: nécessite les valeurs brutes, pas les valeurs scalées
  // Cette fonction est un placeholder - la vraie détection se fait dans parseImuMeasurement
  return 'le';
}

// ============================================================================
// Helpers BLE Spécifiques
// ============================================================================

/** Extrait les UUIDs 128-bit depuis advertisement DataView */
export function extractUUIDsFromAdvertisement(view: DataView): string[] {
  const uuids: string[] = [];
  let offset = 0;

  while (offset < view.byteLength) {
    const length = view.getUint8(offset);
    if (length === 0) break;
    const type = view.getUint8(offset + 1);

    // 0x02 = Incomplete List of 16-bit UUIDs
    // 0x03 = Complete List of 16-bit UUIDs
    // 0x06 = Incomplete List of 128-bit UUIDs
    // 0x07 = Complete List of 128-bit UUIDs
    if (type === 0x02 || type === 0x03) {
      const uuidCount = (length - 1) / 2;
      for (let i = 0; i < uuidCount; i++) {
        const uuid16 = view.getUint16(offset + 2 + i * 2, true);
        uuids.push(`0000${uuid16.toString(16).padStart(4, '0')}-0000-1000-8000-00805f9b34fb`);
      }
    } else if (type === 0x06 || type === 0x07) {
      const uuidCount = (length - 1) / 16;
      for (let i = 0; i < uuidCount; i++) {
        const uuidOffset = offset + 2 + i * 16;
        const bytes = new Uint8Array(view.buffer, view.byteOffset + uuidOffset, 16);
        // Little-endian dans advertisement - convert to array for reverse()
        const parts = [
          Array.from(bytes.slice(12, 16)).reverse(),
          Array.from(bytes.slice(10, 12)).reverse(),
          Array.from(bytes.slice(8, 10)).reverse(),
          Array.from(bytes.slice(6, 8)).reverse(),
          Array.from(bytes.slice(0, 6)).reverse()
        ];
        const hex = parts.flat().map(b => b.toString(16).padStart(2, '0')).join('');
        uuids.push(`${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20,32)}`);
      }
    }

    offset += length + 1;
  }

  return uuids;
}