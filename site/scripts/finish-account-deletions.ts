// Completes account deletions left halfway (`borrando` mark set, D-22). Safe to repeat.
// Usage: npm run finish-deletions          (leonidario-dev)
//        npm run finish-deletions -- --prod --confirmar leonidario-prod
import { deleteAccount, findUnfinishedDeletions } from '../src/server/account-deletion';
import { connectToFirebase } from './shared/firebase-cli-connection';

const { firestore, auth, projectId } = connectToFirebase();
const pendingUids = await findUnfinishedDeletions(firestore);
for (const uid of pendingUids) {
  await deleteAccount(firestore, auth, uid);
  console.log(`Cuenta ${uid} borrada.`);
}
console.log(`${pendingUids.length} borrados completados en ${projectId}.`);
process.exit(0);
