// D-20 rehearsal on leonidario-dev: back up, validate the backup, empty the database, restore and compare.
// The comparison reads the database as the SDK returns it, before and after, without going through the backup
// format: that way a conversion that loses data cannot hide (Codex review 06).
// It empties the database: it only runs on leonidario-dev, with --confirmar leonidario-dev, and with writes closed.
//
// Usage: npm run rehearse-backup -- --confirmar leonidario-dev
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateBackup } from '../src/server/backup/backup-file';
import { findFirstDifference } from '../src/server/backup/deep-difference';
import { countDocuments, exportBackup, readRawDocuments, restoreBackup } from '../src/server/backup/firestore-backup';
import { DEV_PROJECT_ID } from '../src/server/service-account-credential';
import { connectToFirebase, hasCliFlag, readCliOption } from './shared/firebase-cli-connection';

if (hasCliFlag('prod')) throw new Error('El ensayo vacía la base: solo corre en leonidario-dev.');
if (readCliOption('confirmar') !== DEV_PROJECT_ID)
  throw new Error(`El ensayo vacía la base: agrega --confirmar ${DEV_PROJECT_ID}`);
const { firestore, projectId } = connectToFirebase();
if (projectId !== DEV_PROJECT_ID) throw new Error(`El ensayo solo corre en ${DEV_PROJECT_ID}, no en ${projectId}.`);

const startedAtMs = Date.now();
const rawBefore = await readRawDocuments(firestore);
const backup = await exportBackup(firestore, projectId);
mkdirSync(join('..', 'respaldos'), { recursive: true });
const backupPath = join('..', 'respaldos', `${projectId}-ensayo-${backup.creado.replace(/[:.]/g, '-')}.json`);
writeFileSync(backupPath, JSON.stringify(backup));
console.log(`1. Respaldo: ${backup.documentos.length} documentos en ${backupPath}`);

// Before deleting: the file, read back, must rebuild exactly what the database holds.
const documentsFromFile = validateBackup(firestore, JSON.parse(JSON.stringify(backup)));
for (const document of documentsFromFile) {
  const difference = findFirstDifference(rawBefore.get(document.path), document.data, document.path);
  if (difference) throw new Error(`El respaldo no reproduce la base (${difference}); se detiene sin borrar nada.`);
}
if (documentsFromFile.length !== rawBefore.size)
  throw new Error('El respaldo no tiene todos los documentos; se detiene sin borrar nada.');
console.log('2. Respaldo validado contra la base, sin borrar nada todavía');

for (const collection of await firestore.listCollections()) await firestore.recursiveDelete(collection);
const remainingCount = await countDocuments(firestore);
console.log(`3. Base vaciada: quedan ${remainingCount} documentos`);
if (remainingCount !== 0) throw new Error('La base no quedó vacía; se detiene sin restaurar encima.');

const restoredCount = await restoreBackup(firestore, JSON.parse(JSON.stringify(backup)));
console.log(`4. Restaurados ${restoredCount} documentos`);

const rawAfter = await readRawDocuments(firestore);
let difference: string | null =
  rawAfter.size === rawBefore.size ? null : `${rawBefore.size} documentos antes, ${rawAfter.size} después`;
for (const [path, data] of rawBefore) difference ??= findFirstDifference(data, rawAfter.get(path), path);
const elapsedSeconds = Math.round((Date.now() - startedAtMs) / 1000);
console.log(
  `5. Comparación en crudo: ${difference ? `DISTINTA (${difference})` : 'la base quedó igual que antes'} (${elapsedSeconds} s)`,
);
process.exit(difference ? 1 : 0);
