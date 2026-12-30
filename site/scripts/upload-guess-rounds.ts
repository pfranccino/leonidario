// Uploads the photos' answers of /adivina to Firestore, from the file design/tools/prepare_guess_photos.py writes. That
// file is never in the repository (D-30). The photos go to Cloudflare first, or the game would ask for missing ones.
// The ranking of a round belongs to its number: a round already published does not change its photos or its place.
//
// Usage: npm run upload-guess-rounds -- --archivo ../map/adivina-privado/tandas.json
//        ... --prod --confirmar leonidario-prod
import { readFileSync } from 'node:fs';
import { parseRound, ROUND_COUNT, type GuessScene } from '../src/domain/guess/rounds';
import { writeRounds } from '../src/server/guess/rounds-store';
import { connectToFirebase, readCliOption } from './shared/firebase-cli-connection';

const path = readCliOption('archivo');
if (!path) throw new Error('Falta --archivo');
const rounds = (JSON.parse(readFileSync(path, 'utf8')) as unknown[]).map((round, index): GuessScene[] => {
  const scenes = parseRound(round);
  if (!scenes) throw new Error(`La tanda ${index + 1} está incompleta`);
  return scenes;
});
if (rounds.length < ROUND_COUNT) throw new Error(`Hay ${rounds.length} tandas y el sitio abre ${ROUND_COUNT}`);
const { firestore, projectId } = connectToFirebase();
await writeRounds(firestore, rounds);
console.log(`${rounds.length} tandas guardadas en ${projectId}.`);

// The Firestore connection keeps the process alive; it is closed on purpose.
process.exit(0);
