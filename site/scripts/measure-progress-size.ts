// Measures the account progress format (D-22) with the real ids: document size according to Firestore's formula and
// bytes sent on download, with and without compression. Usage: npx tsx scripts/measure-progress-size.ts
// https://firebase.google.com/docs/firestore/storage-size
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { encodeEntry, type DeviceEntry, type ProgressDocument } from '../src/domain/progress/sync-protocol';

const pointsData = JSON.parse(readFileSync('src/data/leonida.json', 'utf8')) as { puntos: [string][] };
const stickerIds = pointsData.puntos.map(([id]) => id);

// Size according to Firestore: string = UTF-8 bytes + 1; integer = 8; boolean = 1; map = sum of its fields;
// array = sum of its values; each field adds its name (bytes + 1). Document = name + 32 + fields.
function firestoreValueSize(value: unknown): number {
  if (typeof value === 'string') return Buffer.byteLength(value) + 1;
  if (typeof value === 'number') return 8;
  if (typeof value === 'boolean' || value === null) return 1;
  if (Array.isArray(value)) return value.reduce((total: number, item) => total + firestoreValueSize(item), 0);
  if (typeof value === 'object')
    return Object.entries(value as object).reduce(
      (total, [fieldName, fieldValue]) => total + Buffer.byteLength(fieldName) + 1 + firestoreValueSize(fieldValue),
      0,
    );
  return 0;
}
const firestoreDocumentSize = (uid: string, document: object) =>
  Buffer.byteLength(`progreso/${uid}`) + 1 + 16 + 32 + firestoreValueSize(document);

function buildSampleDocument(
  stuckCount: number,
  maxRevision: number,
  deviceCount: number,
  operationsPerResult: number,
): ProgressDocument {
  const entries: Record<string, number> = {};
  stickerIds.slice(0, stuckCount).forEach((id, index) => (entries[id] = encodeEntry(1 + (index % maxRevision), 1)));
  const devices: Record<string, DeviceEntry> = {};
  for (let deviceIndex = 0; deviceIndex < deviceCount; deviceIndex++) {
    devices[`dispositivo-${String(deviceIndex).padStart(16, '0')}`] = {
      seq: 1000 + deviceIndex,
      visto: Date.now(),
      res: {
        epoca: 0,
        seq: 1000 + deviceIndex,
        ops: stickerIds.slice(0, operationsPerResult).map((id) => ({ id, r: 'ok' as const, rev: 2 })),
      },
    };
  }
  return { v: 1, epoca: 0, e: entries, disp: devices };
}

const scenarios: [string, ProgressDocument][] = [
  ['Chico: 50 pegadas, 1 dispositivo, lotes de 5', buildSampleDocument(50, 1, 1, 5)],
  ['Mediano: 1.000 pegadas, revisiones hasta 3, 3 dispositivos, lotes de 20', buildSampleDocument(1000, 3, 3, 20)],
  [
    'Completo: todas, revisiones hasta 5, 10 dispositivos, lotes de 50',
    buildSampleDocument(stickerIds.length, 5, 10, 50),
  ],
  [
    'Peor caso: todas, revisiones hasta 50, 10 dispositivos con lotes de 500',
    buildSampleDocument(stickerIds.length, 50, 10, 500),
  ],
];

const formatKibibytes = (bytes: number) => `${(bytes / 1024).toFixed(1)} KiB`;
console.log('| Caso | Documento en Firestore | Descarga (JSON) | Descarga comprimida |');
console.log('|---|---:|---:|---:|');
for (const [scenarioName, document] of scenarios) {
  const downloadJson = JSON.stringify({ epoca: document.epoca, e: document.e });
  const storedSize = firestoreDocumentSize('x'.repeat(28), { ...document, ritmo: { minuto: 1, n: 1 } });
  console.log(
    `| ${scenarioName} | ${formatKibibytes(storedSize)} | ${formatKibibytes(Buffer.byteLength(downloadJson))} | ${formatKibibytes(gzipSync(downloadJson).length)} |`,
  );
}
console.log(`\nLímite de Firestore: 1.024 KiB por documento. Ids en los datos: ${stickerIds.length}.`);
