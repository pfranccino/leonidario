// Progress in Firestore (D-22): one transaction per batch on progreso/{uid}. The transaction function has no external
// effects, because Firestore may retry it; the response comes from the result that is finally committed.
import type { Firestore } from 'firebase-admin/firestore';
import {
  applyBatch,
  applyReset,
  publicView,
  type Batch,
  type BatchResult,
  type ProgressDocument,
  type Rejection,
} from '../../domain/progress/sync-protocol';
import { DELETING_FIELD, PROGRESS_COLLECTION, USERS_COLLECTION } from '../firestore-collections';

/** Batches per minute and account. The browser's normal interval is 30 seconds: this only stops abuse. */
export const MAX_BATCHES_PER_MINUTE = 20;

/** STORAGE FORMAT: `ritmo` (rate) is saved on the document as `{ minuto, n }`. */
type StoredProgressDocument = ProgressDocument & { ritmo?: { minuto: number; n: number } };

/** HTTP status and body for /api/progreso. WIRE FORMAT: the browser reads these Spanish body keys. */
export type ProgressResponse =
  | { status: 200; body: { resultado: BatchResult } | { epoca: number } }
  | { status: 409; body: { rechazo: Rejection } }
  | { status: 403; body: { error: 'cuenta' | 'borrando' } }
  | { status: 429; body: { error: 'frecuencia' } };

export type ProgressRequest = { kind: 'batch'; batch: Batch } | { kind: 'reset'; epoch: number };

function parseStoredDocument(rawData: unknown): StoredProgressDocument | null {
  if (typeof rawData !== 'object' || rawData === null) return null;
  const candidate = rawData as Partial<StoredProgressDocument>;
  const isValid =
    candidate.v === 1 &&
    typeof candidate.epoca === 'number' &&
    typeof candidate.e === 'object' &&
    typeof candidate.disp === 'object';
  return isValid ? (candidate as StoredProgressDocument) : null;
}

/**
 * Deletion barrier (D-22): while the progress is marked `borrando` nothing writes. With no previous progress, the
 * account must exist in usuarios/{uid} and not be being deleted; that extra read happens once per account.
 */
export async function processProgressRequest(
  firestore: Firestore,
  uid: string,
  request: ProgressRequest,
  nowMs: number,
): Promise<ProgressResponse> {
  const progressRef = firestore.collection(PROGRESS_COLLECTION).doc(uid);
  return firestore.runTransaction(async (transaction): Promise<ProgressResponse> => {
    const progressSnapshot = await transaction.get(progressRef);
    let storedDocument: StoredProgressDocument | null = null;
    if (progressSnapshot.exists) {
      storedDocument = parseStoredDocument(progressSnapshot.data());
      if (!storedDocument) throw new Error(`progreso/${uid} con formato desconocido`);
      if (storedDocument.borrando) return { status: 403, body: { error: 'borrando' } };
    } else {
      const profileSnapshot = await transaction.get(firestore.collection(USERS_COLLECTION).doc(uid));
      if (!profileSnapshot.exists) return { status: 403, body: { error: 'cuenta' } };
      if (profileSnapshot.data()?.[DELETING_FIELD]) return { status: 403, body: { error: 'borrando' } };
    }

    const currentMinute = Math.floor(nowMs / 60_000);
    const rate =
      storedDocument?.ritmo?.minuto === currentMinute ? storedDocument.ritmo : { minuto: currentMinute, n: 0 };

    if (request.kind === 'reset') {
      const resetOutcome = applyReset(storedDocument, request.epoch);
      if (!resetOutcome.ok) return { status: 409, body: { rechazo: resetOutcome.rejection } };
      if (resetOutcome.changed) transaction.set(progressRef, resetOutcome.document);
      return { status: 200, body: { epoca: resetOutcome.document.epoca } };
    }

    const batchOutcome = applyBatch(storedDocument, request.batch, nowMs);
    if (!batchOutcome.ok) return { status: 409, body: { rechazo: batchOutcome.rejection } };
    // A retry gets the same response without writing.
    if (!batchOutcome.changed) return { status: 200, body: { resultado: batchOutcome.result } };
    if (rate.n >= MAX_BATCHES_PER_MINUTE) return { status: 429, body: { error: 'frecuencia' } };
    transaction.set(progressRef, { ...batchOutcome.document, ritmo: { minuto: currentMinute, n: rate.n + 1 } });
    return { status: 200, body: { resultado: batchOutcome.result } };
  });
}

export type ProgressDownload =
  { deleting: true } | { deleting: false; view: ReturnType<typeof publicView>; version: string };

/** State to download. `version` changes with every write: it serves as the ETag to answer 304. */
export async function readProgressForDownload(firestore: Firestore, uid: string): Promise<ProgressDownload> {
  const progressSnapshot = await firestore.collection(PROGRESS_COLLECTION).doc(uid).get();
  const storedDocument = progressSnapshot.exists ? parseStoredDocument(progressSnapshot.data()) : null;
  if (storedDocument?.borrando) return { deleting: true };
  const version = progressSnapshot.updateTime?.toMillis().toString(36) ?? 'vacio';
  return { deleting: false, view: publicView(storedDocument), version };
}
