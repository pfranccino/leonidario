// The photos and answers of /adivina in Firestore: adivinaTandas/{tanda}. Only the server reads them (D-09).
import type { Firestore } from 'firebase-admin/firestore';
import { parseRound, type GuessScene } from '../../domain/guess/rounds';
import { GUESS_ROUNDS_COLLECTION } from '../firestore-collections';

/** A round almost never changes: with this, playing hardly reads Firestore. */
const CACHE_DURATION_MS = 300_000;
const cachedRounds = new Map<number, { scenes: GuessScene[]; validUntilMs: number }>();

export async function readRound(firestore: Firestore, round: number, nowMs: number): Promise<GuessScene[]> {
  const cached = cachedRounds.get(round);
  if (cached && cached.validUntilMs > nowMs) return cached.scenes;
  const snapshot = await firestore.collection(GUESS_ROUNDS_COLLECTION).doc(String(round)).get();
  const scenes = parseRound(snapshot.data()?.['fotos']);
  if (!scenes) throw new Error(`Falta la tanda ${round} en Firestore o está incompleta`);
  cachedRounds.set(round, { scenes, validUntilMs: nowMs + CACHE_DURATION_MS });
  return scenes;
}

/** Writes the rounds from number 1, all or none. */
export async function writeRounds(firestore: Firestore, rounds: readonly GuessScene[][]): Promise<void> {
  const batch = firestore.batch();
  rounds.forEach((fotos, index) => {
    batch.set(firestore.collection(GUESS_ROUNDS_COLLECTION).doc(String(index + 1)), { fotos });
  });
  await batch.commit();
}
