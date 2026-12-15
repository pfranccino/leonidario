// Exports the whole Firestore database to a JSON file (D-20). By default into ../respaldos/, outside site/ and
// outside git; afterwards copy it off this machine (for example to your Drive).
//
// Usage: npm run backup
//        npm run backup -- --prod --confirmar leonidario-prod
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { exportBackup } from '../src/server/backup/firestore-backup';
import { connectToFirebase, readCliOption } from './shared/firebase-cli-connection';

const { firestore, projectId } = connectToFirebase();
const backup = await exportBackup(firestore, projectId);
const outputFolder = readCliOption('carpeta') ?? join('..', 'respaldos');
mkdirSync(outputFolder, { recursive: true });
const outputFile = join(outputFolder, `${projectId}-${backup.creado.replace(/[:.]/g, '-')}.json`);
writeFileSync(outputFile, JSON.stringify(backup));
console.log(`${backup.documentos.length} documentos de ${projectId} en ${outputFile}`);

// The Firestore connection keeps the process alive; it is closed on purpose.
process.exit(0);
