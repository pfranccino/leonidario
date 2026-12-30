// The rounds of /adivina: what each photo has and what the browser may know of it. The answers live in Firestore, never
// in the repository nor in the page (D-30). Pure.
// WIRE AND STORAGE FORMAT: property names stay in Spanish, like the rest of the site's API.
import type { LatLng } from '../../viewer/data/points-model';

/** Rounds open to everybody. A new one is uploaded to Firestore first (npm run upload-guess-rounds) and opened here. */
export const ROUND_COUNT = 10;
export const PHOTOS_PER_ROUND = 5;

/** What the browser gets before guessing: the id is random and says nothing about the place. */
export interface GuessPhoto {
  id: string;
  ancho: number;
  alto: number;
}

/** What it gets after guessing. */
export interface GuessAnswer {
  nombre: string;
  lugar: string;
  zona: string;
  posicion: LatLng;
  real: string;
  realPosicion: LatLng;
  cerca: { id: string; tipo: string; metros: number };
  /** What changes in English. */
  en: { nombre: string; tipo: string };
}

export type GuessScene = GuessPhoto & GuessAnswer;

export const isRoundNumber = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= ROUND_COUNT;

export const photoOf = ({ id, ancho, alto }: GuessScene): GuessPhoto => ({ id, ancho, alto });
export const answerOf = ({
  nombre,
  lugar,
  zona,
  posicion,
  real,
  realPosicion,
  cerca,
  en,
}: GuessScene): GuessAnswer => ({
  nombre,
  lugar,
  zona,
  posicion,
  real,
  realPosicion,
  cerca,
  en,
});

const isText = (value: unknown): boolean => typeof value === 'string' && value !== '';
const isPair = (value: unknown): boolean =>
  Array.isArray(value) &&
  value.length === 2 &&
  value.every((part) => typeof part === 'number' && Number.isFinite(part));

function isScene(value: unknown): value is GuessScene {
  if (typeof value !== 'object' || value === null) return false;
  const scene = value as Record<string, unknown>;
  const nearby = scene['cerca'] as Record<string, unknown> | undefined;
  const english = scene['en'] as Record<string, unknown> | undefined;
  return (
    typeof scene['id'] === 'string' &&
    /^[a-f0-9]{12}$/.test(scene['id']) &&
    [scene['nombre'], scene['zona'], scene['real'], nearby?.['id'], nearby?.['tipo']].every(isText) &&
    [english?.['nombre'], english?.['tipo']].every(isText) &&
    typeof scene['lugar'] === 'string' &&
    [scene['ancho'], scene['alto'], nearby?.['metros']].every((size) => typeof size === 'number') &&
    isPair(scene['posicion']) &&
    isPair(scene['realPosicion'])
  );
}

/** The scenes of a round as they come from a file or from Firestore, or null if something is missing. */
export const parseRound = (value: unknown): GuessScene[] | null =>
  Array.isArray(value) && value.length === PHOTOS_PER_ROUND && value.every(isScene) ? value : null;
