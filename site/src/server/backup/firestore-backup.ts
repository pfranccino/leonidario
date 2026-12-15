// Export, restore and inspection of the whole Firestore database for backups (D-20).
import type { DocumentData, DocumentSnapshot, Firestore, CollectionReference } from 'firebase-admin/firestore';
import { splitIntoWriteBatches, validateBackup, type BackedUpDocument, type BackupFile } from './backup-file';
import { encodeFirestoreValue } from './firestore-value-codec';

/** Walks every collection, subcollections included, even under documents that do not exist. */
async function forEachDocument(firestore: Firestore, visit: (snapshot: DocumentSnapshot) => void): Promise<void> {
  async function walk(collections: CollectionReference[]): Promise<void> {
    for (const collection of collections) {
      for (const documentRef of await collection.listDocuments()) {
        const snapshot = await documentRef.get();
        if (snapshot.exists) visit(snapshot);
        await walk(await documentRef.listCollections());
      }
    }
  }
  await walk(await firestore.listCollections());
}

export async function exportBackup(firestore: Firestore, projectId: string): Promise<BackupFile> {
  const documents: BackedUpDocument[] = [];
  await forEachDocument(firestore, (snapshot) =>
    documents.push({ ruta: snapshot.ref.path, datos: encodeFirestoreValue(snapshot.data()) }),
  );
  documents.sort((left, right) => left.ruta.localeCompare(right.ruta));
  return { formato: 1, proyecto: projectId, creado: new Date().toISOString(), documentos: documents };
}

export async function countDocuments(firestore: Firestore): Promise<number> {
  let total = 0;
  await forEachDocument(firestore, () => total++);
  return total;
}

/**
 * Reads the database as the SDK returns it, without going through the backup format, so the rehearsal compares with
 * a criterion independent of the codec.
 */
export async function readRawDocuments(firestore: Firestore): Promise<Map<string, DocumentData>> {
  const documentsByPath = new Map<string, DocumentData>();
  await forEachDocument(firestore, (snapshot) => documentsByPath.set(snapshot.ref.path, snapshot.data() ?? {}));
  return documentsByPath;
}

/**
 * Validates everything and then writes in batches. If a batch fails, the error says how many documents were already
 * written: a restore of several batches is not atomic.
 */
export async function restoreBackup(firestore: Firestore, backup: BackupFile): Promise<number> {
  const restorableDocuments = validateBackup(firestore, backup);
  const estimatedBytesByPath = new Map(
    backup.documentos.map((document) => [document.ruta, document.ruta.length + JSON.stringify(document.datos).length]),
  );
  let writtenCount = 0;
  const writeBatches = splitIntoWriteBatches(
    restorableDocuments,
    (document) => estimatedBytesByPath.get(document.path) ?? 0,
  );
  for (const documentsInBatch of writeBatches) {
    const writeBatch = firestore.batch();
    for (const document of documentsInBatch) writeBatch.set(firestore.doc(document.path), document.data);
    try {
      await writeBatch.commit();
    } catch (error) {
      const message = (error as Error).message;
      throw new Error(
        `La restauración falló después de escribir ${writtenCount} de ${restorableDocuments.length} documentos: ${message}`,
        { cause: error },
      );
    }
    writtenCount += documentsInBatch.length;
  }
  return writtenCount;
}
