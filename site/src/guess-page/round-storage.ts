// The rounds played, so a reload does not give another chance or lose what was played, and the player of the ranking.
import { PHOTOS_PER_ROUND, type GuessAnswer, type GuessPhoto } from '../domain/guess/rounds';
import type { LatLng } from '../viewer/data/points-model';

// STORAGE FORMAT: { tandas: { [number]: { fotos, intentos, respuestas, puntos } } }. The key does not change once
// published. The map page reads it too (public/boot/game-tab.js).
const STORAGE_KEY = 'leonidario:adivina';

export interface SavedRound {
  fotos: GuessPhoto[];
  intentos: LatLng[];
  /** The answers already seen: a finished round opens without asking for them again. */
  respuestas: GuessAnswer[];
  puntos: number;
}

function readSaved<T>(key: string): Partial<T> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return typeof saved === 'object' && saved !== null ? saved : {};
  } catch {
    return {}; // private mode or damaged data: as if nothing had been played
  }
}

function writeSaved(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: it is played the same, without surviving a reload */
  }
}

const isPosition = (value: unknown): value is LatLng =>
  Array.isArray(value) && value.length === 2 && value.every((part) => Number.isFinite(part));

export function loadRound(round: number): SavedRound | null {
  const saved = readSaved<{ tandas: Record<string, Partial<SavedRound>> }>(STORAGE_KEY).tandas?.[round];
  if (!Array.isArray(saved?.intentos) || !Array.isArray(saved.respuestas) || !Array.isArray(saved.fotos)) return null;
  const { fotos, intentos, respuestas, puntos = 0 } = saved;
  if (!intentos.length || !intentos.every(isPosition) || fotos.length !== PHOTOS_PER_ROUND) return null;
  if (intentos.length !== respuestas.length) return null;
  // The rounds played on staging before the English version do not bring these names.
  const answers = respuestas.map((answer: GuessAnswer & { en?: GuessAnswer['en'] }) => ({
    ...answer,
    en: answer.en ?? { nombre: answer.nombre, tipo: answer.cerca.tipo },
  }));
  return { fotos, intentos, respuestas: answers, puntos };
}

/** False if another tab has got as far in this round: the first answers count, and nothing is written. */
export function saveRound(round: number, played: SavedRound): boolean {
  if ((loadRound(round)?.intentos.length ?? 0) >= played.intentos.length) return false;
  const { tandas } = readSaved<{ tandas: Record<string, SavedRound> }>(STORAGE_KEY);
  writeSaved(STORAGE_KEY, { tandas: { ...tandas, [round]: played } });
  return true;
}

// STORAGE FORMAT: { jugador: string, apodo: string, tandas: { [number]: { apodo, puntos, puesto } } }. Whoever already
// entered a ranking does not see its form again, and the nickname is ready for the next one.
const RANKING_KEY = 'leonidario:adivina-ranking';

export interface SavedResult {
  apodo: string;
  puntos: number;
  puesto: number;
}
export interface SavedPlayer {
  jugador: string;
  apodo: string;
  tandas: Partial<Record<number, SavedResult>>;
}

function createPlayerId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function loadPlayer(): SavedPlayer {
  const { jugador, apodo, tandas } = readSaved<SavedPlayer>(RANKING_KEY);
  return typeof jugador === 'string' && typeof apodo === 'string'
    ? { jugador, apodo, tandas: tandas ?? {} }
    : { jugador: createPlayerId(), apodo: '', tandas: {} };
}

/** The player with what other tabs have saved since: there is one player, and their rounds add up. */
export function refreshPlayer(player: SavedPlayer): SavedPlayer {
  const { jugador, tandas } = readSaved<SavedPlayer>(RANKING_KEY);
  return typeof jugador === 'string' ? { ...player, jugador, tandas: { ...tandas, ...player.tandas } } : player;
}

export function savePlayer(player: SavedPlayer): SavedPlayer {
  const updated = refreshPlayer(player);
  writeSaved(RANKING_KEY, updated);
  return updated;
}
