// The ranking of /adivina in Firestore: adivina/tanda-{n} holds the best results, ready to be read as one document, and
// adivina/tanda-{n}/resultados/{jugador} each result. The browser never talks to Firestore (D-09).
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { addToRanking, RANKING_SIZE, type RankingEntry } from '../../domain/guess/ranking';
import type { LatLng } from '../../viewer/data/points-model';
import { GUESS_COLLECTION, GUESS_RESULTS_COLLECTION } from '../firestore-collections';

/** Nobody signs in to play, so each round has a daily ceiling: the free quota of writes is shared with the progress. */
export const MAX_RESULTS_PER_ROUND_AND_DAY = 1000;

export type SubmitOutcome = { kind: 'saved'; entry: RankingEntry; rank: number } | { kind: 'full' };

const roundDocument = (firestore: Firestore, round: number) =>
  firestore.collection(GUESS_COLLECTION).doc(`tanda-${round}`);

const readEntries = (data: FirebaseFirestore.DocumentData | undefined): RankingEntry[] =>
  Array.isArray(data?.['mejores']) ? (data['mejores'] as RankingEntry[]) : [];

export async function readRanking(firestore: Firestore, round: number): Promise<RankingEntry[]> {
  return readEntries((await roundDocument(firestore, round).get()).data());
}

/** Saves the first result of a player for the round. Sending it again returns the one already saved. */
export async function submitResult(
  firestore: Firestore,
  round: number,
  playerId: string,
  entry: RankingEntry,
  guesses: readonly LatLng[],
): Promise<SubmitOutcome> {
  const roundRef = roundDocument(firestore, round);
  const results = roundRef.collection(GUESS_RESULTS_COLLECTION);
  const resultRef = results.doc(playerId);
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const resultsToday = (await results.where('creado', '>=', startOfDay).count().get()).data().count;

  const saved = await firestore.runTransaction(async (transaction): Promise<RankingEntry | null> => {
    const [roundSnapshot, resultSnapshot] = await transaction.getAll(roundRef, resultRef);
    const previous = resultSnapshot?.data();
    if (previous) return { apodo: previous['apodo'] as string, puntos: previous['puntos'] as number };
    if (resultsToday >= MAX_RESULTS_PER_ROUND_AND_DAY) return null;
    transaction.create(resultRef, {
      ...entry,
      intentos: guesses.map(([lat, lng]) => ({ lat, lng })),
      creado: FieldValue.serverTimestamp(),
    });
    const entries = readEntries(roundSnapshot?.data());
    const updated = addToRanking(entries, entry);
    if (updated !== entries) transaction.set(roundRef, { mejores: updated }, { merge: true });
    return entry;
  });
  if (!saved) return { kind: 'full' };
  const above = (await results.where('puntos', '>', saved.puntos).count().get()).data().count;
  return { kind: 'saved', entry: saved, rank: above + 1 };
}

/** Deletes the results of a round with that nickname and rebuilds the public list. Returns how many there were. */
export async function removeNickname(firestore: Firestore, round: number, nickname: string): Promise<number> {
  const roundRef = roundDocument(firestore, round);
  const results = roundRef.collection(GUESS_RESULTS_COLLECTION);
  return firestore.runTransaction(async (transaction) => {
    // The round is read so that a result arriving meanwhile makes this start again.
    await transaction.get(roundRef);
    const found = await transaction.get(results.where('apodo', '==', nickname));
    const best = await transaction.get(results.orderBy('puntos', 'desc').limit(RANKING_SIZE + found.size));
    const mejores = best.docs
      .filter((result) => result.get('apodo') !== nickname)
      .slice(0, RANKING_SIZE)
      .map((result) => ({ apodo: result.get('apodo') as string, puntos: result.get('puntos') as number }));
    for (const result of found.docs) transaction.delete(result.ref);
    transaction.set(roundRef, { mejores });
    return found.size;
  });
}
