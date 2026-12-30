// The ranking of each round of /adivina: what travels between the page and /api/adivina, and how it is ordered. Pure.
// WIRE FORMAT: property names stay in Spanish, like the rest of the site's API.
import type { LatLng } from '../../viewer/data/points-model';
import { distanceInMeters } from '../map/calibration';
import { isRoundNumber, PHOTOS_PER_ROUND } from './rounds';
import { pointsForDistance } from './scoring';

export const RANKING_SIZE = 50;

export interface RankingEntry {
  apodo: string;
  puntos: number;
}

export interface GuessSubmission {
  tanda: number;
  /** Random id kept by the browser: one result per round for each. */
  jugador: string;
  apodo: unknown;
  intentos: LatLng[];
}

const PLAYER_ID = /^[a-f0-9]{32}$/;
// The points frame, with room for a pin left in the sea.
const isPosition = (value: unknown): value is LatLng =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every((part) => typeof part === 'number' && Number.isFinite(part) && Math.abs(part) <= 1000);

/** The body of the POST, or null if it does not have the right shape. The nickname is checked apart (nickname.ts). */
export function parseSubmission(body: unknown): GuessSubmission | null {
  if (typeof body !== 'object' || body === null) return null;
  const { tanda, jugador, apodo, intentos } = body as Record<string, unknown>;
  if (!isRoundNumber(tanda) || typeof jugador !== 'string' || !PLAYER_ID.test(jugador)) return null;
  if (!Array.isArray(intentos) || intentos.length !== PHOTOS_PER_ROUND || !intentos.every(isPosition)) return null;
  return { tanda, jugador, apodo, intentos };
}

/** One guess, which is what an answer costs: { tanda, foto (from 0), intento }. */
export function parseGuess(body: unknown): { tanda: number; foto: number } | null {
  if (typeof body !== 'object' || body === null) return null;
  const { tanda, foto, intento } = body as Record<string, unknown>;
  if (!isRoundNumber(tanda) || !isPosition(intento)) return null;
  if (typeof foto !== 'number' || !Number.isInteger(foto) || foto < 0 || foto >= PHOTOS_PER_ROUND) return null;
  return { tanda, foto };
}

export const totalPointsOf = (guesses: readonly LatLng[], answers: readonly LatLng[]): number =>
  answers.reduce((sum, answer, index) => {
    const guess = guesses[index];
    return guess ? sum + pointsForDistance(distanceInMeters(guess, answer)) : sum;
  }, 0);

/** The list with one more result, or the same list if it does not get in. On a tie, whoever arrived first stays above. */
export function addToRanking(entries: readonly RankingEntry[], entry: RankingEntry): readonly RankingEntry[] {
  const position = entries.findIndex(({ puntos }) => puntos < entry.puntos);
  const at = position === -1 ? entries.length : position;
  if (at >= RANKING_SIZE) return entries;
  return [...entries.slice(0, at), entry, ...entries.slice(at)].slice(0, RANKING_SIZE);
}

/** The public list is cached for a few seconds: whoever has just entered sees themselves anyway. */
export function withOwnEntry(entries: readonly RankingEntry[], own: RankingEntry): readonly RankingEntry[] {
  return entries.some(({ apodo, puntos }) => apodo === own.apodo && puntos === own.puntos)
    ? entries
    : addToRanking(entries, own);
}
