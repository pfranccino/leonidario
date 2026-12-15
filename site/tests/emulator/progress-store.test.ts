import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Batch } from '../../src/domain/progress/sync-protocol';
import {
  MAX_BATCHES_PER_MINUTE,
  processProgressRequest,
  readProgressForDownload,
  type ProgressRequest,
} from '../../src/server/progress/progress-store';
import { areWritesOpen } from '../../src/server/progress/writes-switch';
import { clearFirestoreEmulator } from './emulator-reset';

// D-22 against the Firestore emulator: the /api/progreso transaction.
const app = initializeApp({ projectId: 'demo-leonidario' }, 'emulator-progress-store');
const firestore = getFirestore(app);

beforeEach(clearFirestoreEmulator);

const DEVICE_A = 'dispositivo-aaaaaaaa';
const DEVICE_B = 'dispositivo-bbbbbbbb';
const NOW_MS = Date.UTC(2026, 11, 9, 12);

const buildBatch = (deviceKey: string, sequence: number, operations: Batch['ops'], epoch = 0): Batch => ({
  epoca: epoch,
  disp: deviceKey,
  seq: sequence,
  ops: operations,
});
const batchRequest = (batch: Batch): ProgressRequest => ({ kind: 'batch', batch });
const process = (uid: string, request: ProgressRequest, nowMs = NOW_MS) =>
  processProgressRequest(firestore, uid, request, nowMs);

describe('processProgressRequest (D-22)', () => {
  it('does not create progress without an account in usuarios/{uid}', async () => {
    const response = await process('nobody', batchRequest(buildBatch(DEVICE_A, 1, [{ id: 'x', estado: 1, base: 0 }])));
    expect(response).toEqual({ status: 403, body: { error: 'cuenta' } });
    expect((await firestore.doc('progreso/nobody').get()).exists).toBe(false);
  });

  it('an account being deleted receives no progress, whether or not the document exists', async () => {
    await firestore.doc('usuarios/u1').set({ rol: null, borrando: true });
    const withoutDocument = await process(
      'u1',
      batchRequest(buildBatch(DEVICE_A, 1, [{ id: 'x', estado: 1, base: 0 }])),
    );
    expect(withoutDocument.status).toBe(403);
    await firestore.doc('usuarios/u2').set({ rol: null });
    await firestore.doc('progreso/u2').set({ v: 1, epoca: 0, e: {}, disp: {}, borrando: true });
    const withDocument = await process('u2', { kind: 'reset', epoch: 0 });
    expect(withDocument).toEqual({ status: 403, body: { error: 'borrando' } });
  });

  it('applies a batch, and a retry returns the same without writing', async () => {
    await firestore.doc('usuarios/u').set({ rol: null });
    const batch = buildBatch(DEVICE_A, 1, [{ id: 'x', estado: 1, base: 0 }]);
    const firstResponse = await process('u', batchRequest(batch));
    expect(firstResponse).toEqual({
      status: 200,
      body: { resultado: { epoca: 0, seq: 1, ops: [{ id: 'x', r: 'ok', rev: 1 }] } },
    });
    const updateTimeBefore = (await firestore.doc('progreso/u').get()).updateTime;
    const retryResponse = await process('u', batchRequest(batch), NOW_MS + 1000);
    expect(retryResponse).toEqual(firstResponse);
    expect((await firestore.doc('progreso/u').get()).updateTime?.toMillis()).toBe(updateTimeBefore?.toMillis());
    const download = await readProgressForDownload(firestore, 'u');
    expect(download.deleting === false && download.view).toEqual({ epoca: 0, e: { x: 3 } });
  });

  it('two phones at once on the same revision: one applies and the other matches', async () => {
    await firestore.doc('usuarios/u').set({ rol: null });
    await process('u', batchRequest(buildBatch(DEVICE_A, 1, [{ id: 'x', estado: 1, base: 0 }])));
    const [responseA, responseB] = await Promise.all([
      process('u', batchRequest(buildBatch(DEVICE_A, 2, [{ id: 'x', estado: 0, base: 1 }]))),
      process(
        'u',
        batchRequest(
          buildBatch(DEVICE_B, 1, [
            { id: 'x', estado: 0, base: 1 },
            { id: 'y', estado: 1, base: 0 },
          ]),
        ),
      ),
    ]);
    const firstOutcomes = [responseA, responseB].map((response) =>
      response.status === 200 && 'resultado' in response.body ? response.body.resultado.ops[0]?.r : null,
    );
    // Both want to remove 'x' from revision 1: the first removes it and the second matches.
    expect(firstOutcomes.sort()).toEqual(['igual', 'ok']);
    const download = await readProgressForDownload(firestore, 'u');
    expect(download.deleting === false && download.view.e).toEqual({ x: 4, y: 3 });
  });

  it('rejects an old epoch and a retired device', async () => {
    await firestore.doc('usuarios/u').set({ rol: null });
    await process('u', batchRequest(buildBatch(DEVICE_A, 1, [{ id: 'x', estado: 1, base: 0 }])));
    expect(await process('u', { kind: 'reset', epoch: 0 })).toEqual({ status: 200, body: { epoca: 1 } });
    expect(await process('u', { kind: 'reset', epoch: 0 })).toEqual({ status: 200, body: { epoca: 1 } });
    const oldEpoch = await process('u', batchRequest(buildBatch(DEVICE_A, 2, [{ id: 'y', estado: 1, base: 0 }])));
    expect(oldEpoch).toEqual({ status: 409, body: { rechazo: 'epoca' } });
    const retired = await process('u', batchRequest(buildBatch(DEVICE_A, 2, [{ id: 'y', estado: 1, base: 0 }], 1)));
    expect(retired).toEqual({ status: 409, body: { rechazo: 'retirado' } });
  });

  it(`stops more than ${MAX_BATCHES_PER_MINUTE} batches per minute without reading another document`, async () => {
    await firestore.doc('usuarios/u').set({ rol: null });
    for (let sequence = 1; sequence <= MAX_BATCHES_PER_MINUTE; sequence++) {
      const response = await process(
        'u',
        batchRequest(buildBatch(DEVICE_A, sequence, [{ id: `p${sequence}`, estado: 1, base: 0 }])),
      );
      expect(response.status).toBe(200);
    }
    const extraBatch = buildBatch(DEVICE_A, MAX_BATCHES_PER_MINUTE + 1, [{ id: 'q', estado: 1, base: 0 }]);
    expect((await process('u', batchRequest(extraBatch))).status).toBe(429);
    expect((await process('u', batchRequest(extraBatch), NOW_MS + 60_000)).status).toBe(200);
  });

  it('an account without progress downloads an empty album without creating anything', async () => {
    const download = await readProgressForDownload(firestore, 'no-progress');
    expect(download).toMatchObject({ deleting: false, view: { epoca: 0, e: {} } });
    expect((await firestore.doc('progreso/no-progress').get()).exists).toBe(false);
  });

  it('respects the writes switch, with cache', async () => {
    await firestore.doc('config/sitio').set({ escrituras: false });
    expect(await areWritesOpen(firestore, NOW_MS)).toBe(false);
    await firestore.doc('config/sitio').set({ escrituras: true });
    expect(await areWritesOpen(firestore, NOW_MS + 30_000)).toBe(false); // still cached
    expect(await areWritesOpen(firestore, NOW_MS + 61_000)).toBe(true);
  });
});
