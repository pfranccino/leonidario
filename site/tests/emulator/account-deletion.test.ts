import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Batch } from '../../src/domain/progress/sync-protocol';
import { deleteAccount, findUnfinishedDeletions } from '../../src/server/account-deletion';
import { processProgressRequest } from '../../src/server/progress/progress-store';
import { clearAuthEmulator, clearFirestoreEmulator } from './emulator-reset';

// Account deletion (D-16, D-22) against the Auth and Firestore emulators.
const app = initializeApp({ projectId: 'demo-leonidario' }, 'emulator-account-deletion');
const firestore = getFirestore(app);
const auth = getAuth(app);

beforeEach(async () => {
  await clearFirestoreEmulator();
  await clearAuthEmulator();
});

const firstBatch: Batch = { epoca: 0, disp: 'dispositivo-aaaaaaaa', seq: 1, ops: [{ id: 'x', estado: 1, base: 0 }] };

async function createAccountWithProgress(): Promise<string> {
  const user = await auth.createUser({
    email: 'ana@ejemplo.cl',
    displayName: 'Ana',
    photoURL: 'https://ejemplo.cl/a.png',
  });
  await firestore.doc(`usuarios/${user.uid}`).set({ rol: null, alias: null });
  await processProgressRequest(firestore, user.uid, { kind: 'batch', batch: firstBatch }, Date.now());
  return user.uid;
}

describe('deleteAccount', () => {
  it('deletes the Auth user, their progress and their document, and leaves other accounts intact', async () => {
    const uid = await createAccountWithProgress();
    const otherUser = await auth.createUser({ email: 'beto@ejemplo.cl' });
    await firestore.doc(`usuarios/${otherUser.uid}`).set({ rol: null, alias: null });
    await deleteAccount(firestore, auth, uid);
    await expect(auth.getUser(uid)).rejects.toMatchObject({ code: 'auth/user-not-found' });
    expect((await firestore.doc(`progreso/${uid}`).get()).exists).toBe(false);
    expect((await firestore.doc(`usuarios/${uid}`).get()).exists).toBe(false);
    expect((await auth.getUser(otherUser.uid)).email).toBe('beto@ejemplo.cl');
    expect((await firestore.doc(`usuarios/${otherUser.uid}`).get()).exists).toBe(true);
  });

  it('can be repeated, and afterwards no progress is created again', async () => {
    const uid = await createAccountWithProgress();
    await deleteAccount(firestore, auth, uid);
    await deleteAccount(firestore, auth, uid);
    const lateBatch = { ...firstBatch, disp: 'dispositivo-bbbbbbbb' };
    const response = await processProgressRequest(firestore, uid, { kind: 'batch', batch: lateBatch }, Date.now());
    expect(response).toEqual({ status: 403, body: { error: 'cuenta' } });
    expect((await firestore.doc(`progreso/${uid}`).get()).exists).toBe(false);
  });

  it('with the mark set, a sync in progress does not write, and the script finishes the deletion', async () => {
    const uid = await createAccountWithProgress();
    // Simulates a deletion that failed after the first step.
    await firestore.doc(`usuarios/${uid}`).update({ borrando: true });
    await firestore.doc(`progreso/${uid}`).update({ borrando: true });
    const secondBatch: Batch = { ...firstBatch, seq: 2, ops: [{ id: 'y', estado: 1, base: 0 }] };
    const response = await processProgressRequest(firestore, uid, { kind: 'batch', batch: secondBatch }, Date.now());
    expect(response).toEqual({ status: 403, body: { error: 'borrando' } });
    expect(await findUnfinishedDeletions(firestore)).toEqual([uid]);
    for (const pendingUid of await findUnfinishedDeletions(firestore)) await deleteAccount(firestore, auth, pendingUid);
    expect(await findUnfinishedDeletions(firestore)).toEqual([]);
    await expect(auth.getUser(uid)).rejects.toMatchObject({ code: 'auth/user-not-found' });
  });
});
