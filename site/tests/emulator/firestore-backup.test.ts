import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, GeoPoint, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it } from 'vitest';
import { findFirstDifference } from '../../src/server/backup/deep-difference';
import {
  countDocuments,
  exportBackup,
  readRawDocuments,
  restoreBackup,
} from '../../src/server/backup/firestore-backup';
import { createFirstModerator } from '../../src/server/first-moderator';
import { clearAuthEmulator, clearFirestoreEmulator } from './emulator-reset';

// Runs against the emulators (firebase emulators:exec sets FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST).
// Rehearsal of D-20 and D-09 without touching a real project.
const app = initializeApp({ projectId: 'demo-leonidario' }, 'emulator-backup');
const firestore = getFirestore(app);
firestore.settings({ useBigInt: true });
const auth = getAuth(app);

async function clearEmulators() {
  await clearFirestoreEmulator();
  await clearAuthEmulator();
}
beforeEach(clearEmulators);

/** Backs up, empties, restores and checks that the raw database is unchanged. Returns the restored documents. */
async function backupAndRestore() {
  const rawBefore = await readRawDocuments(firestore);
  const backup = JSON.parse(JSON.stringify(await exportBackup(firestore, 'demo-leonidario')));
  await clearEmulators();
  expect(await countDocuments(firestore)).toBe(0);
  await restoreBackup(firestore, backup);
  const rawAfter = await readRawDocuments(firestore);
  expect(rawAfter.size).toBe(rawBefore.size);
  for (const [path, data] of rawBefore) expect(findFirstDifference(data, rawAfter.get(path), path)).toBeNull();
  return rawAfter;
}

describe('backup and restore (D-20)', () => {
  it('an emptied and restored database is raw-identical, with subcollections and every type', async () => {
    await firestore.doc('pois/a').set({
      nombre: 'Flamenco',
      creado: new Timestamp(1796600000, 5),
      lugar: new GeoPoint(1, 2),
      grande: 9007199254740993n,
      vector: FieldValue.vector([0.25, -2]),
      bytes: Buffer.from([1, 2, 3]),
    });
    await firestore.doc('pois/a/historial/1').set({ cambio: 'alta', ref: firestore.doc('pois/a') });
    await firestore.doc('progreso/ana').set({ ids: ['a', 'b'], raro: Number.NaN });
    // Subcollection under a document that does not exist: listDocuments still finds it.
    await firestore.doc('fantasma/x/hijos/1').set({ vive: true });
    for (let index = 0; index < 450; index++) await firestore.doc(`indice_v/${index}`).set({ version: index }); // more than one batch

    const restoredDocuments = await backupAndRestore();
    expect(restoredDocuments.size).toBe(454);
    const restoredPoi = restoredDocuments.get('pois/a');
    expect(restoredPoi?.['grande']).toBe(9007199254740993n);
    expect(findFirstDifference(restoredPoi?.['vector'], FieldValue.vector([0.25, -2]))).toBeNull();
  });

  it('restores a backup over 10 MiB without exceeding the per-request limit', { timeout: 120_000 }, async () => {
    const padding = 'x'.repeat(30 * 1024);
    const bulkWriter = firestore.bulkWriter();
    for (let index = 0; index < 400; index++)
      void bulkWriter.set(firestore.doc(`grandes/${index}`), { padding, index });
    await bulkWriter.close();
    const backup = await exportBackup(firestore, 'demo-leonidario');
    expect(JSON.stringify(backup).length).toBeGreaterThan(10 * 1024 * 1024);
    await backupAndRestore();
  });
});

describe('first moderator (D-09)', () => {
  it('creates it once, with an audit entry, and keeps the user fields', async () => {
    const ana = await auth.createUser({ email: 'ana@ejemplo.cl' });
    await auth.createUser({ email: 'beto@ejemplo.cl' });
    await firestore.doc(`usuarios/${ana.uid}`).set({ alias: 'ana' });

    expect(await createFirstModerator(firestore, auth, 'ana@ejemplo.cl')).toBe(ana.uid);
    expect((await firestore.doc(`usuarios/${ana.uid}`).get()).data()).toMatchObject({ alias: 'ana', rol: 'moderador' });
    await expect(createFirstModerator(firestore, auth, 'beto@ejemplo.cl')).rejects.toThrow(/Ya hay un moderador/);

    const auditEntries = (await firestore.collection('auditoria').get()).docs.map((document) => document.data());
    expect(auditEntries).toHaveLength(1);
    expect(auditEntries[0]).toMatchObject({ accion: 'primer-moderador', uid: ana.uid });
    expect(auditEntries[0]?.['fecha']).toBeInstanceOf(Timestamp);
  });

  it('two simultaneous grants leave a single moderator and a single audit entry', async () => {
    await auth.createUser({ email: 'ana@ejemplo.cl' });
    await auth.createUser({ email: 'beto@ejemplo.cl' });
    const outcomes = await Promise.allSettled([
      createFirstModerator(firestore, auth, 'ana@ejemplo.cl'),
      createFirstModerator(firestore, auth, 'beto@ejemplo.cl'),
    ]);
    expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
    expect((await firestore.collection('usuarios').where('rol', '==', 'moderador').get()).size).toBe(1);
    expect((await firestore.collection('auditoria').get()).size).toBe(1);
  });

  it('refuses when the person never signed in', async () => {
    await expect(createFirstModerator(firestore, auth, 'nadie@ejemplo.cl')).rejects.toThrow(/no ha iniciado sesión/);
  });
});
