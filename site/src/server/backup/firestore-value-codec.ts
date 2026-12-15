// Firestore value <-> JSON codec for the backup (D-20). Firestore stores types JSON does not have; each one is written
// as an object with a single key starting with "$" and rebuilt the same way on restore. A user map whose only key
// starts with "$" is wrapped in "$mapa" so it is not mistaken for one of those types.
//
// FILE FORMAT: the "$" tags are written in backup files. They stay in Spanish so older backups can still be restored.
//
// The exporting Firestore instance must have useBigInt: without it, an integer above Number.MAX_SAFE_INTEGER loses
// precision when read, before it gets here (Codex review 06).
import { DocumentReference, FieldValue, Firestore, GeoPoint, Timestamp } from 'firebase-admin/firestore';

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

// firebase-admin does not export the vector class; it is taken from an empty vector.
const VectorValue = FieldValue.vector([]).constructor as new (...args: never[]) => { toArray(): number[] };

const isPlainObject = (value: object): boolean => {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

export function encodeFirestoreValue(value: unknown): JsonValue {
  if (value === null) return null;
  if (typeof value === 'boolean' || typeof value === 'string') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : { $numero: String(value) };
  if (typeof value === 'bigint') return { $entero: value.toString() };
  if (value instanceof Timestamp) return { $fecha: { s: value.seconds, ns: value.nanoseconds } };
  if (value instanceof GeoPoint) return { $geo: [value.latitude, value.longitude] };
  if (value instanceof DocumentReference) return { $ref: value.path };
  if (value instanceof VectorValue) return { $vector: value.toArray() };
  if (value instanceof Uint8Array) return { $bytes: Buffer.from(value).toString('base64') };
  if (Array.isArray(value)) return value.map(encodeFirestoreValue);
  if (typeof value === 'object' && isPlainObject(value)) {
    const encodedMap: Record<string, JsonValue> = {};
    for (const [key, fieldValue] of Object.entries(value)) encodedMap[key] = encodeFirestoreValue(fieldValue);
    const keys = Object.keys(encodedMap);
    const looksLikeTag = keys.length === 1 && keys[0]?.startsWith('$');
    return looksLikeTag ? { $mapa: encodedMap } : encodedMap;
  }
  const typeName = typeof value === 'object' ? (value.constructor?.name ?? 'objeto') : typeof value;
  throw new Error(`Tipo que el respaldo no sabe guardar: ${typeName}`);
}

function isNumberArray(value: JsonValue, expectedLength?: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === 'number') &&
    (expectedLength === undefined || value.length === expectedLength)
  );
}

function decodeTaggedValue(tag: string, payload: JsonValue, firestore: Firestore): unknown {
  switch (tag) {
    case '$numero':
      if (payload !== 'NaN' && payload !== 'Infinity' && payload !== '-Infinity')
        throw new Error(`$numero inválido: ${String(payload)}`);
      return Number(payload);
    case '$entero':
      if (typeof payload !== 'string' || !/^-?\d+$/.test(payload))
        throw new Error(`$entero inválido: ${String(payload)}`);
      return BigInt(payload);
    case '$fecha': {
      const timestamp = payload as { s?: unknown; ns?: unknown };
      if (typeof timestamp?.s !== 'number' || typeof timestamp?.ns !== 'number') throw new Error('$fecha inválida');
      return new Timestamp(timestamp.s, timestamp.ns);
    }
    case '$geo':
      if (!isNumberArray(payload, 2)) throw new Error('$geo inválido');
      return new GeoPoint(payload[0] as number, payload[1] as number);
    case '$ref':
      if (typeof payload !== 'string') throw new Error('$ref inválida');
      return firestore.doc(payload);
    case '$vector':
      if (!isNumberArray(payload)) throw new Error('$vector inválido');
      return FieldValue.vector(payload);
    case '$bytes':
      if (typeof payload !== 'string') throw new Error('$bytes inválido');
      return Buffer.from(payload, 'base64');
    case '$mapa':
      if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) throw new Error('$mapa inválido');
      return Object.fromEntries(
        Object.entries(payload).map(([key, fieldValue]) => [key, decodeFirestoreValue(fieldValue, firestore)]),
      );
    default:
      throw new Error(`Etiqueta desconocida en el respaldo: ${tag}`);
  }
}

/** Rebuilds the value and fails with a clear message if a tag carries something that does not fit. */
export function decodeFirestoreValue(value: JsonValue, firestore: Firestore): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => decodeFirestoreValue(item, firestore));
  const entries = Object.entries(value);
  const [firstEntry] = entries;
  if (entries.length === 1 && firstEntry && firstEntry[0].startsWith('$')) {
    const [tag, payload] = firstEntry;
    return decodeTaggedValue(tag, payload, firestore);
  }
  return Object.fromEntries(entries.map(([key, fieldValue]) => [key, decodeFirestoreValue(fieldValue, firestore)]));
}
