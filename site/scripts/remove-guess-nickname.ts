// Deletes a nickname from the ranking of /adivina, for the ones the filter lets through.
//
// Usage: npm run remove-nickname -- --apodo "Nombre" --dia 12
//        npm run remove-nickname -- --apodo "Nombre" --dia 12 --prod --confirmar leonidario-prod
// Without --dia it is today's round.
import { dayNumber } from '../src/domain/guess/scoring';
import { removeNickname } from '../src/server/guess/ranking-store';
import { connectToFirebase, readCliOption } from './shared/firebase-cli-connection';

const nickname = readCliOption('apodo');
if (!nickname) throw new Error('Falta --apodo');
const day = Number(readCliOption('dia') ?? dayNumber(new Date()));
if (!Number.isInteger(day)) throw new Error('--dia debe ser un número entero');
const { firestore, projectId } = connectToFirebase();
console.log(`Borrados: ${await removeNickname(firestore, day, nickname)} (día ${day}, ${projectId}).`);

// The Firestore connection keeps the process alive; it is closed on purpose.
process.exit(0);
