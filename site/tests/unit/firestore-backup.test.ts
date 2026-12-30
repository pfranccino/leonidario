import { initializeApp } from 'firebase-admin/app';
import { FieldValue, GeoPoint, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import {
  MAX_BYTES_PER_BATCH,
  MAX_DOCUMENTS_PER_BATCH,
  accountUidsInBackup,
  splitIntoWriteBatches,
  validateBackup,
  withoutDeletedAccounts,
  withoutGuessRanking,
  type BackupFile,
} from '../../src/server/backup/backup-file';
import { findFirstDifference } from '../../src/server/backup/deep-difference';
import { decodeFirestoreValue, encodeFirestoreValue } from '../../src/server/backup/firestore-value-codec';

// No network: the instance is only used to build references and vectors.
const firestore = getFirestore(initializeApp({ projectId: 'demo-unidad' }, 'unit-backup'));
const roundTrip = (value: unknown) =>
  decodeFirestoreValue(JSON.parse(JSON.stringify(encodeFirestoreValue(value))), firestore);

describe('backup value codec', () => {
  it('stores and rebuilds every Firestore type, with its type and its value', () => {
    const original = {
      text: 'Vice City',
      number: 42.5,
      specialNumbers: [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
      nothing: null,
      flag: true,
      large: 9007199254740993n, // above Number.MAX_SAFE_INTEGER
      negative: -9223372036854775808n,
      date: new Timestamp(1796600000, 123456789),
      place: new GeoPoint(-33.45, -70.66),
      reference: firestore.doc('pois/abc'),
      vector: FieldValue.vector([0.5, -1, 3]),
      bytes: Buffer.from([0, 1, 254, 255]),
      nested: { list: [1, { a: 'b' }], empty: {} },
    };
    const restored = roundTrip(original);
    expect(findFirstDifference(original, restored)).toBeNull();
    expect(typeof (restored as typeof original).large).toBe('bigint');
    expect((restored as typeof original).large).toBe(9007199254740993n);
  });

  it('does not mistake a user map for a special type', () => {
    const original = { trick: { $fecha: 'no es una fecha' }, other: { $ref: 'tampoco' } };
    expect(roundTrip(original)).toEqual(original);
  });

  it('rejects classes it cannot store instead of turning them into maps', () => {
    class UnknownClass {
      value = 1;
    }
    expect(() => encodeFirestoreValue({ field: new UnknownClass() })).toThrow(/no sabe guardar: UnknownClass/);
    expect(() => encodeFirestoreValue(new Map())).toThrow(/no sabe guardar: Map/);
    expect(() => encodeFirestoreValue(() => 1)).toThrow(/no sabe guardar/);
  });

  it('rejects malformed or unknown tags', () => {
    expect(() => decodeFirestoreValue({ $entero: '12.5' }, firestore)).toThrow(/\$entero inválido/);
    expect(() => decodeFirestoreValue({ $fecha: { s: 'x' } }, firestore)).toThrow(/\$fecha inválida/);
    expect(() => decodeFirestoreValue({ $geo: [1] }, firestore)).toThrow(/\$geo inválido/);
    expect(() => decodeFirestoreValue({ $vector: ['a'] }, firestore)).toThrow(/\$vector inválido/);
    expect(() => decodeFirestoreValue({ $numero: '7' }, firestore)).toThrow(/\$numero inválido/);
    expect(() => decodeFirestoreValue({ $inventado: 1 }, firestore)).toThrow(/Etiqueta desconocida/);
  });
});

describe('findFirstDifference', () => {
  it('tells a vector apart from a map with the same numbers', () => {
    expect(findFirstDifference({ v: FieldValue.vector([1, 2]) }, { v: { _values: [1, 2] } })).toMatch(
      /clases distintas/,
    );
  });
  it('tells a large integer apart from its rounded version', () => {
    expect(findFirstDifference(9007199254740993n, 9007199254740992n)).not.toBeNull();
    expect(findFirstDifference(9007199254740993n, 9007199254740992)).toMatch(/tipos distintos/);
  });
  it('treats NaN as equal to NaN, and equal dates as equal', () => {
    expect(findFirstDifference(Number.NaN, Number.NaN)).toBeNull();
    expect(findFirstDifference(new Timestamp(1, 2), new Timestamp(1, 2))).toBeNull();
    expect(findFirstDifference(new Timestamp(1, 2), new Timestamp(1, 3))).not.toBeNull();
  });
});

describe('validateBackup, before writing', () => {
  const header = { formato: 1, proyecto: 'demo', creado: 'hoy' };
  it('accepts a correct backup and returns the rebuilt data', () => {
    const restorable = validateBackup(firestore, {
      ...header,
      documentos: [{ ruta: 'pois/a', datos: { n: { $entero: '5' } } }],
    });
    expect(restorable[0]?.data['n']).toBe(5n);
  });
  it('rejects bad structure, paths, duplicates and values, naming the document', () => {
    expect(() => validateBackup(firestore, null)).toThrow(/no es un objeto/);
    expect(() => validateBackup(firestore, { ...header, formato: 2, documentos: [] })).toThrow(/Formato/);
    expect(() => validateBackup(firestore, { formato: 1, documentos: [] })).toThrow(/proyecto o fecha/);
    expect(() => validateBackup(firestore, { ...header, documentos: [{ ruta: 'pois', datos: {} }] })).toThrow(
      /Documento 0/,
    );
    const duplicated = [
      { ruta: 'pois/a', datos: {} },
      { ruta: 'pois/a', datos: {} },
    ];
    expect(() => validateBackup(firestore, { ...header, documentos: duplicated })).toThrow(/ruta repetida/);
    const withBadValue = [
      { ruta: 'pois/a', datos: {} },
      { ruta: 'pois/b', datos: { f: { $fecha: 'mal' } } },
    ];
    expect(() => validateBackup(firestore, { ...header, documentos: withBadValue })).toThrow(/Documento 1 \(pois\/b\)/);
  });
});

describe('splitIntoWriteBatches', () => {
  it('cuts by document count', () => {
    const batches = splitIntoWriteBatches(
      Array.from({ length: 850 }, (_, index) => index),
      () => 1,
    );
    expect(batches.map((batch) => batch.length)).toEqual([MAX_DOCUMENTS_PER_BATCH, MAX_DOCUMENTS_PER_BATCH, 50]);
  });
  it('cuts by size even with few documents', () => {
    const documentBytes = 30 * 1024; // 400 of these are about 11.7 MiB, more than Firestore's limit
    const batches = splitIntoWriteBatches(
      Array.from({ length: 400 }, (_, index) => index),
      () => documentBytes,
    );
    expect(batches.length).toBeGreaterThan(1);
    for (const batch of batches) expect(batch.length * documentBytes).toBeLessThanOrEqual(MAX_BYTES_PER_BATCH);
  });
  it('a document bigger than the cap still goes, alone in its batch', () => {
    expect(splitIntoWriteBatches(['a', 'b'], () => MAX_BYTES_PER_BATCH + 1)).toEqual([['a'], ['b']]);
  });
});

describe('backup without deleted accounts (D-16)', () => {
  const backup: BackupFile = {
    formato: 1,
    proyecto: 'demo',
    creado: '2026-12-09',
    documentos: [
      { ruta: 'usuarios/alive', datos: { rol: null } },
      { ruta: 'progreso/alive', datos: { v: 1 } },
      { ruta: 'usuarios/deleted', datos: { rol: null } },
      { ruta: 'progreso/deleted', datos: { v: 1 } },
      { ruta: 'usuarios/deleted/sub/x', datos: {} },
      { ruta: 'pois/a', datos: { titulo: 'A' } },
      { ruta: 'auditoria/1', datos: { uid: 'deleted' } },
    ],
  };
  it('finds the accounts in the backup', () =>
    expect(accountUidsInBackup(backup).sort()).toEqual(['alive', 'deleted']));
  it('removes only the personal documents of accounts that no longer exist', () => {
    const remainingPaths = withoutDeletedAccounts(backup, new Set(['alive'])).documentos.map(
      (document) => document.ruta,
    );
    expect(remainingPaths).toEqual(['usuarios/alive', 'progreso/alive', 'pois/a', 'auditoria/1']);
  });
});

describe('withoutGuessRanking', () => {
  it('leaves out the ranking and its results, and keeps the rounds', () => {
    const paths = ['adivina/tanda-1', 'adivina/tanda-1/resultados/x', 'adivinaTandas/1', 'usuarios/a'];
    const backup = { formato: 1, proyecto: 'p', creado: '', documentos: paths.map((ruta) => ({ ruta, datos: {} })) };
    expect(withoutGuessRanking(backup as BackupFile).documentos.map(({ ruta }) => ruta)).toEqual([
      'adivinaTandas/1',
      'usuarios/a',
    ]);
  });
});
