// What the page asks the server about a round: its photos and, after each guess, where that photo was.
import type { GuessAnswer, GuessPhoto } from '../domain/guess/rounds';
import type { LatLng } from '../viewer/data/points-model';

const REQUEST_TIMEOUT_MS = 10_000;

async function requestJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { ...options, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return (await response.json()) as T;
}

export const requestPhotos = async (round: number): Promise<GuessPhoto[]> =>
  (await requestJson<{ fotos: GuessPhoto[] }>(`/api/adivina/tanda?tanda=${round}`)).fotos;

export const requestAnswer = (round: number, photoIndex: number, guess: LatLng): Promise<GuessAnswer> =>
  requestJson('/api/adivina/respuesta', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tanda: round, foto: photoIndex, intento: guess }),
  });
