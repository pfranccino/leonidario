// Restores a backup (D-20). It validates the whole file first; only then it writes. Each document in the file is
// written over whatever the database has; what the database has and the backup does not, stays.
// It refuses if the target database is not empty (unless --sobre-base-con-datos) and if the backup belongs to another
// project (unless --desde-otro-proyecto). Production also requires --prod --confirmar leonidario-prod.
// Before restoring with the app open to writes, close them (maintenance window, D-20).
//
// Documents of accounts that no longer exist in Firebase Auth (deleted) are not restored. Neither is the ranking of the
// game, which could bring back results deleted on request: with --con-ranking it is, and those have to be deleted again.
//
// Usage: npm run restore -- --archivo ../respaldos/leonidario-dev-....json
import { readFileSync } from 'node:fs';
import {
  accountUidsInBackup,
  validateBackup,
  withoutDeletedAccounts,
  withoutGuessRanking,
  type BackupFile,
} from '../src/server/backup/backup-file';
import { countDocuments, restoreBackup } from '../src/server/backup/firestore-backup';
import { connectToFirebase, hasCliFlag, readCliOption } from './shared/firebase-cli-connection';

const AUTH_LOOKUP_PAGE_SIZE = 100;

const backupPath = readCliOption('archivo');
if (!backupPath) throw new Error('Falta --archivo');
const backupAsRead = JSON.parse(readFileSync(backupPath, 'utf8')) as BackupFile;
const { firestore, auth, projectId } = connectToFirebase();

// Accounts deleted since the backup was taken do not come back (D-16): whatever does not exist in Auth is skipped.
const uidsInBackup = accountUidsInBackup(backupAsRead);
const existingUids = new Set<string>();
for (let pageStart = 0; pageStart < uidsInBackup.length; pageStart += AUTH_LOOKUP_PAGE_SIZE) {
  const uidPage = uidsInBackup.slice(pageStart, pageStart + AUTH_LOOKUP_PAGE_SIZE);
  const { users } = await auth.getUsers(uidPage.map((uid) => ({ uid })));
  for (const user of users) existingUids.add(user.uid);
}
const withoutAccounts = withoutDeletedAccounts(backupAsRead, existingUids);
const bringsRanking = hasCliFlag('con-ranking');
const backup = bringsRanking ? withoutAccounts : withoutGuessRanking(withoutAccounts);
console.log(
  bringsRanking
    ? 'El ranking del juego vuelve como estaba: borra de nuevo los apodos que pidieron salir desde ese día.'
    : 'El ranking del juego no se restaura. Para traerlo, agrega --con-ranking.',
);
if (existingUids.size < uidsInBackup.length)
  console.log(`Se saltan ${uidsInBackup.length - existingUids.size} cuentas borradas.`);

const documentCount = validateBackup(firestore, backup).length;
if (backup.proyecto !== projectId && !hasCliFlag('desde-otro-proyecto')) {
  throw new Error(
    `El respaldo es de ${backup.proyecto} y el destino es ${projectId}. Agrega --desde-otro-proyecto si es a propósito.`,
  );
}
const existingDocumentCount = await countDocuments(firestore);
if (existingDocumentCount > 0 && !hasCliFlag('sobre-base-con-datos')) {
  throw new Error(
    `${projectId} tiene ${existingDocumentCount} documentos. Agrega --sobre-base-con-datos si de verdad quieres escribir encima.`,
  );
}
const restoredCount = await restoreBackup(firestore, backup);
console.log(
  `${restoredCount} de ${documentCount} documentos restaurados en ${projectId} desde un respaldo de ${backup.proyecto} (${backup.creado})`,
);

// The Firestore connection keeps the process alive; it is closed on purpose.
process.exit(0);
