// Deletes a nickname from the ranking of a round of /adivina: the ones the filter lets through and the ones whose owner
// asks for it.
//
// Usage: npm run remove-nickname -- --apodo "Nombre" --tanda 3
//        npm run remove-nickname -- --apodo "Nombre" --tanda 3 --prod --confirmar leonidario-prod
// Without --tanda it goes through all of them. Nicknames are not unique: if there is more than one result it only lists
// them, and --puntaje 18000 says which one goes, or --todos deletes them all.
import { isRoundNumber, ROUND_COUNT } from '../src/domain/guess/rounds';
import { findNickname, removeNickname } from '../src/server/guess/ranking-store';
import { connectToFirebase, hasCliFlag, readCliOption } from './shared/firebase-cli-connection';

const nickname = readCliOption('apodo');
if (!nickname) throw new Error('Falta --apodo');
const onlyRound = readCliOption('tanda');
const rounds =
  onlyRound === undefined ? Array.from({ length: ROUND_COUNT }, (_, index) => index + 1) : [Number(onlyRound)];
if (!rounds.every(isRoundNumber)) throw new Error(`--tanda debe ser un número de 1 a ${ROUND_COUNT}`);
const pointsOption = readCliOption('puntaje');
const points = pointsOption === undefined ? undefined : Number(pointsOption);
if (points !== undefined && !Number.isInteger(points)) throw new Error('--puntaje debe ser un número sin puntos');

const { firestore, projectId } = connectToFirebase();
const matches: { round: number; puntos: number; creado: Date }[] = [];
for (const round of rounds)
  for (const result of await findNickname(firestore, round, nickname))
    if (points === undefined || result.puntos === points) matches.push({ round, ...result });

for (const { round, puntos, creado } of matches)
  console.log(`Tanda ${round}: ${nickname}, ${puntos} puntos, ${creado.toISOString()}`);
if (matches.length > 1 && !hasCliFlag('todos')) {
  console.log('Hay más de uno y no se borró nada. Elige con --tanda y --puntaje, o agrega --todos.');
} else {
  let removedCount = 0;
  for (const round of new Set(matches.map((match) => match.round)))
    removedCount += await removeNickname(firestore, round, nickname, points);
  console.log(`${removedCount} borrados (${projectId}).`);
}

// The Firestore connection keeps the process alive; it is closed on purpose.
process.exit(0);
