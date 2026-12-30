// The ranking of /adivina in Firestore: adivina/tanda-{n} holds the best results, ready to be read as one document, and
// adivina/tanda-{n}/resultados/{jugador} each result. The browser never talks to Firestore (D-09).
import { FieldValue, type Firestore, type QueryDocumentSnapshot, type Timestamp } from 'firebase-admin/firestore';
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

/** Vercel's cache depends on the whole address: with this, one with extra parameters does not read Firestore either. */
const CACHE_DURATION_MS = 30_000;
const cachedRankings = new Map<number, { entries: Promise<RankingEntry[]>; validUntilMs: number }>();

export function readCachedRanking(firestore: Firestore, round: number, nowMs: number): Promise<RankingEntry[]> {
  const cached = cachedRankings.get(round);
  if (cached && cached.validUntilMs > nowMs) return cached.entries;
  const entries = readRanking(firestore, round);
  cachedRankings.set(round, { entries, validUntilMs: nowMs + CACHE_DURATION_MS });
  entries.catch(() => cachedRankings.delete(round));
  return entries;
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

export interface NicknameResult {
  puntos: number;
  creado: Date;
}

/** The scripts read integers as BigInt (firebase-cli-connection.ts). */
const pointsOf = (result: QueryDocumentSnapshot): number => Number(result.get('puntos'));
const createdOf = (result: QueryDocumentSnapshot): Timestamp => result.get('creado') as Timestamp;

/** The results of a round with that nickname: it is not unique, so they can belong to different people. */
export async function findNickname(firestore: Firestore, round: number, nickname: string): Promise<NicknameResult[]> {
  const results = roundDocument(firestore, round).collection(GUESS_RESULTS_COLLECTION);
  const found = await results.where('apodo', '==', nickname).get();
  return found.docs.map((result) => ({ puntos: pointsOf(result), creado: createdOf(result).toDate() }));
}

/**
 * Deletes the results of a round with that nickname, or only the ones with that score, and rebuilds the public list.
 * Returns how many there were.
 */
export async function removeNickname(
  firestore: Firestore,
  round: number,
  nickname: string,
  points?: number,
): Promise<number> {
  const roundRef = roundDocument(firestore, round);
  const results = roundRef.collection(GUESS_RESULTS_COLLECTION);
  return firestore.runTransaction(async (transaction) => {
    // The round is read so that a result arriving meanwhile makes this start again.
    await transaction.get(roundRef);
    const withNickname = await transaction.get(results.where('apodo', '==', nickname));
    const removed = withNickname.docs.filter((result) => points === undefined || pointsOf(result) === points);
    if (!removed.length) return 0;
    const best = await transaction.get(results.orderBy('puntos', 'desc').limit(RANKING_SIZE + removed.length));
    // The cut can leave out part of a tie, and the first to arrive stays above: the whole tie is read.
    const last = best.docs.at(-1);
    const tied = last ? (await transaction.get(results.where('puntos', '==', pointsOf(last)))).docs : [];
    const candidates = new Map([...best.docs, ...tied].map((result) => [result.id, result]));
    for (const { id } of removed) candidates.delete(id);
    const mejores = [...candidates.values()]
      .sort(
        (left, right) =>
          pointsOf(right) - pointsOf(left) || (createdOf(left).valueOf() < createdOf(right).valueOf() ? -1 : 1),
      )
      .slice(0, RANKING_SIZE)
      .map((result) => ({ apodo: result.get('apodo') as string, puntos: pointsOf(result) }));
    for (const result of removed) transaction.delete(result.ref);
    transaction.set(roundRef, { mejores });
    return removed.length;
  });
}
