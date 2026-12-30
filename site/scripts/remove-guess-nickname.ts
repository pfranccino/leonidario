// Deletes a nickname from the ranking of a round of /adivina, for the ones the filter lets through.
//
// Usage: npm run remove-nickname -- --apodo "Nombre" --tanda 3
//        npm run remove-nickname -- --apodo "Nombre" --tanda 3 --prod --confirmar leonidario-prod
// Without --tanda it goes through all of them.
import { isRoundNumber, ROUND_COUNT } from '../src/domain/guess/rounds';
import { removeNickname } from '../src/server/guess/ranking-store';
import { connectToFirebase, readCliOption } from './shared/firebase-cli-connection';

const nickname = readCliOption('apodo');
if (!nickname) throw new Error('Falta --apodo');
const onlyRound = readCliOption('tanda');
const rounds =
  onlyRound === undefined ? Array.from({ length: ROUND_COUNT }, (_, index) => index + 1) : [Number(onlyRound)];
if (!rounds.every(isRoundNumber)) throw new Error(`--tanda debe ser un número de 1 a ${ROUND_COUNT}`);
const { firestore, projectId } = connectToFirebase();
for (const round of rounds)
  console.log(`Tanda ${round}: ${await removeNickname(firestore, round, nickname)} borrados (${projectId}).`);

// The Firestore connection keeps the process alive; it is closed on purpose.
process.exit(0);
