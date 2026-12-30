// The ranking of the day of /adivina: what travels between the page and /api/adivina, and how it is ordered. Pure.
// WIRE FORMAT: property names stay in Spanish, like the rest of the site's API.
import type { LatLng } from '../../viewer/data/points-model';
import { distanceInMeters } from '../map/calibration';
import { pointsForDistance } from './scoring';

export const RANKING_SIZE = 50;

export interface RankingEntry {
  apodo: string;
  puntos: number;
}

export interface GuessSubmission {
  dia: number;
  /** Random id kept by the browser: one result a day for each. */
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
export function parseSubmission(body: unknown, sceneCount: number): GuessSubmission | null {
  if (typeof body !== 'object' || body === null) return null;
  const { dia, jugador, apodo, intentos } = body as Record<string, unknown>;
  if (!Number.isSafeInteger(dia) || typeof jugador !== 'string' || !PLAYER_ID.test(jugador)) return null;
  if (!Array.isArray(intentos) || intentos.length !== sceneCount || !intentos.every(isPosition)) return null;
  return { dia: dia as number, jugador, apodo, intentos };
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
