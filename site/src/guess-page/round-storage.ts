// The guesses of today, so a reload does not give another chance or lose what was played.
import type { LatLng } from '../viewer/data/points-model';

// STORAGE FORMAT: { dia: number, intentos: [lat, lng][], puntos: number }. The key does not change once published. The
// map page reads it too (public/boot/game-entry.js).
const STORAGE_KEY = 'leonidario:adivina';

const isPosition = (value: unknown): value is LatLng =>
  Array.isArray(value) && value.length === 2 && value.every((part) => Number.isFinite(part));

export function loadGuesses(day: number): LatLng[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as {
      dia?: unknown;
      intentos?: unknown;
    } | null;
    if (saved?.dia !== day || !Array.isArray(saved.intentos)) return [];
    return saved.intentos.every(isPosition) ? saved.intentos : [];
  } catch {
    return []; // private mode or damaged data: the round starts from the first photo
  }
}

export function saveGuesses(day: number, guesses: readonly LatLng[], points: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ dia: day, intentos: guesses, puntos: points }));
  } catch {
    /* private mode: the round is played the same, without surviving a reload */
  }
}

// STORAGE FORMAT: { jugador: string, apodo: string, dia?: number, puntos?: number, puesto?: number }. Whoever already
// entered today does not see the form again, and the nickname is ready the next day.
const RANKING_KEY = 'leonidario:adivina-ranking';

export interface SavedPlayer {
  jugador: string;
  apodo: string;
  dia?: number;
  puntos?: number;
  puesto?: number;
}

function createPlayerId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function loadPlayer(): SavedPlayer {
  try {
    const saved = JSON.parse(localStorage.getItem(RANKING_KEY) ?? 'null') as Partial<SavedPlayer> | null;
    if (typeof saved?.jugador === 'string' && typeof saved.apodo === 'string') return saved as SavedPlayer;
  } catch {
    /* private mode or damaged data: a new player */
  }
  return { jugador: createPlayerId(), apodo: '' };
}

export function savePlayer(player: SavedPlayer): void {
  try {
    localStorage.setItem(RANKING_KEY, JSON.stringify(player));
  } catch {
    /* private mode */
  }
}
