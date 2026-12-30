// The backup file (D-20): its shape, validation, write batching and removal of deleted accounts. No database access
// here except building references to validate paths.
//
// FILE FORMAT: `formato`, `proyecto`, `creado`, `documentos`, `ruta` and `datos` are written in backup files. They stay
// in Spanish so older backups can still be restored.
import type { DocumentData, Firestore } from 'firebase-admin/firestore';
import { GUESS_COLLECTION, PROGRESS_COLLECTION, USERS_COLLECTION } from '../firestore-collections';
import { decodeFirestoreValue, type JsonValue } from './firestore-value-codec';

export type BackedUpDocument = { ruta: string; datos: JsonValue };
export type BackupFile = { formato: 1; proyecto: string; creado: string; documentos: BackedUpDocument[] };
export type RestorableDocument = { path: string; data: DocumentData };

/**
 * Checks the whole file before anything is written: structure, paths, duplicates and every value.
 * Returns the documents already rebuilt, ready to write.
 */
export function validateBackup(firestore: Firestore, backup: unknown): RestorableDocument[] {
  const candidate = backup as Partial<BackupFile> | null;
  if (typeof candidate !== 'object' || candidate === null) throw new Error('El respaldo no es un objeto');
  if (candidate.formato !== 1) throw new Error(`Formato de respaldo desconocido: ${String(candidate.formato)}`);
  if (typeof candidate.proyecto !== 'string' || typeof candidate.creado !== 'string')
    throw new Error('Al respaldo le falta proyecto o fecha');
  if (!Array.isArray(candidate.documentos)) throw new Error('Al respaldo le faltan los documentos');
  const seenPaths = new Set<string>();
  return candidate.documentos.map((document, index) => {
    if (typeof document?.ruta !== 'string') throw new Error(`Documento ${index}: sin ruta`);
    if (seenPaths.has(document.ruta)) throw new Error(`Documento ${index}: ruta repetida ${document.ruta}`);
    seenPaths.add(document.ruta);
    try {
      firestore.doc(document.ruta); // throws if the path is not a document path
      const data = decodeFirestoreValue(document.datos, firestore);
      if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Error('los datos no son un mapa');
      return { path: document.ruta, data: data as DocumentData };
    } catch (error) {
      throw new Error(`Documento ${index} (${document.ruta}): ${(error as Error).message}`, { cause: error });
    }
  });
}

// Firestore accepts up to 500 writes and 10 MiB per request. Batches are cut earlier: 400 documents or an estimated
// 8 MiB (the backup JSON weighs more than Firestore's encoding, so the margin is enough).
export const MAX_DOCUMENTS_PER_BATCH = 400;
export const MAX_BYTES_PER_BATCH = 8 * 1024 * 1024;

export function splitIntoWriteBatches<Item>(items: Item[], estimateBytes: (item: Item) => number): Item[][] {
  const batches: Item[][] = [];
  let currentBatch: Item[] = [];
  let currentBytes = 0;
  for (const item of items) {
    const itemBytes = estimateBytes(item);
    const batchIsFull =
      currentBatch.length >= MAX_DOCUMENTS_PER_BATCH || currentBytes + itemBytes > MAX_BYTES_PER_BATCH;
    if (currentBatch.length > 0 && batchIsFull) {
      batches.push(currentBatch);
      currentBatch = [];
      currentBytes = 0;
    }
    currentBatch.push(item);
    currentBytes += itemBytes;
  }
  if (currentBatch.length > 0) batches.push(currentBatch);
  return batches;
}

// Deleted accounts (D-16, D-22): their personal documents do not come back even if the backup predates the deletion.
// A deleted account no longer exists in Firebase Auth, which is not restored from these backups.
const PERSONAL_DOCUMENT_PATH = new RegExp(`^(${USERS_COLLECTION}|${PROGRESS_COLLECTION})/([^/]+)(/|$)`);
const accountUidOf = (path: string): string | undefined => PERSONAL_DOCUMENT_PATH.exec(path)?.[2];

/** Uids of the accounts whose personal documents appear in the backup. */
export const accountUidsInBackup = (backup: BackupFile): string[] => [
  ...new Set(backup.documentos.flatMap((document) => accountUidOf(document.ruta) ?? [])),
];

/** Removes from the backup the personal documents of accounts that no longer exist. */
export function withoutDeletedAccounts(backup: BackupFile, existingUids: ReadonlySet<string>): BackupFile {
  return {
    ...backup,
    documentos: backup.documentos.filter((document) => {
      const uid = accountUidOf(document.ruta);
      return uid === undefined || existingUids.has(uid);
    }),
  };
}

/**
 * Removes the ranking of the game from the backup. Its results have no account, so nothing says which ones were deleted
 * on request after the backup was taken: restoring them would make them public again (D-30).
 */
export const withoutGuessRanking = (backup: BackupFile): BackupFile => ({
  ...backup,
  documentos: backup.documentos.filter((document) => !document.ruta.startsWith(`${GUESS_COLLECTION}/`)),
});
