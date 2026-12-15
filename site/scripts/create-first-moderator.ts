// Creates the first moderator (D-09). The person must have signed in at least once.
//
// Usage: npm run first-moderator -- --email you@mail
//        npm run first-moderator -- --email you@mail --prod --confirmar leonidario-prod
import { createFirstModerator } from '../src/server/first-moderator';
import { connectToFirebase, readCliOption } from './shared/firebase-cli-connection';

const email = readCliOption('email');
if (!email) throw new Error('Falta --email');
const { firestore, auth, projectId } = connectToFirebase();
const uid = await createFirstModerator(firestore, auth, email);
console.log(`Listo: ${uid} es moderador en ${projectId}.`);

// The Firestore connection keeps the process alive; it is closed on purpose.
process.exit(0);
