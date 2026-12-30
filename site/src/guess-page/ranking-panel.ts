// The ranking of the day: the list, the nickname form and the place of whoever has just entered.
import { parseNickname } from '../domain/guess/nickname';
import { withOwnEntry, type RankingEntry } from '../domain/guess/ranking';
import type { LatLng } from '../viewer/data/points-model';
import { requireElement } from '../viewer/core/dom';
import { formatNumber } from './format';
import { loadPlayer, savePlayer } from './round-storage';

const API_PATH = '/api/adivina';
const REQUEST_TIMEOUT_MS = 10_000;
const NICKNAME_REJECTED = 'Ese apodo no se puede usar. Prueba con otro, de 2 a 16 letras o números.';
const ERROR_TEXTS: Record<string, string> = {
  apodo: NICKNAME_REJECTED,
  dia: 'Ya empezó otro día. Recarga la página para jugar las fotos nuevas.',
  cerrado: 'El ranking está cerrado por ahora. Tu resultado sigue guardado aquí.',
};

const form = requireElement<HTMLFormElement>('#adivina-apodo-form');
const nicknameField = requireElement<HTMLInputElement>('#adivina-apodo');
const submitButton = requireElement<HTMLButtonElement>('#adivina-apodo-enviar');
const formError = requireElement('#adivina-apodo-error');
const placeText = requireElement('#adivina-puesto');
const list = requireElement('#adivina-ranking');
const statusBox = requireElement('#adivina-ranking-estado');
const statusText = requireElement('#adivina-ranking-mensaje');
const retryButton = requireElement('#adivina-ranking-reintentar');

export interface RankingPanel {
  /** Draws the list. `guesses` is the finished round, or null if today's is not finished. */
  show(guesses: readonly LatLng[] | null): void;
}

export function createRankingPanel(day: number): RankingPanel {
  const player = loadPlayer();
  let finishedGuesses: readonly LatLng[] | null = null;
  let loadNumber = 0;
  const ownEntry = (): RankingEntry | null =>
    player.dia === day && player.puntos !== undefined ? { apodo: player.apodo, puntos: player.puntos } : null;

  function showStatus(message: string, canRetry = false): void {
    statusText.textContent = message;
    statusBox.hidden = message === '';
    retryButton.hidden = !canRetry;
  }

  function renderEntries(entries: readonly RankingEntry[]): void {
    const own = ownEntry();
    let isOwnMarked = false;
    list.replaceChildren(
      ...entries.map((entry, index) => {
        const row = document.createElement('li');
        const place = document.createElement('span');
        place.textContent = String(index + 1);
        const nickname = document.createElement('b');
        nickname.textContent = entry.apodo;
        const points = document.createElement('span');
        points.textContent = formatNumber(entry.puntos);
        if (own && !isOwnMarked && entry.apodo === own.apodo && entry.puntos === own.puntos) {
          isOwnMarked = true;
          row.setAttribute('aria-current', 'true');
        }
        row.append(place, nickname, points);
        return row;
      }),
    );
  }

  function renderOwn(): void {
    const own = ownEntry();
    form.hidden = own !== null || finishedGuesses === null;
    placeText.textContent = own && player.puesto ? `Entraste en el puesto ${formatNumber(player.puesto)}.` : '';
    if (!form.hidden && !nicknameField.value) nicknameField.value = player.apodo;
  }

  async function load(): Promise<void> {
    const currentLoad = ++loadNumber;
    if (!list.childElementCount) showStatus('Cargando el ranking…');
    try {
      const response = await fetch(`${API_PATH}?dia=${day}`, {
        // Vercel's cache is enough: the browser's would show the list from before entering.
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`Ranking: ${response.status}`);
      const { mejores } = (await response.json()) as { mejores: RankingEntry[] };
      if (currentLoad !== loadNumber) return;
      const own = ownEntry();
      const entries = own ? withOwnEntry(mejores, own) : mejores;
      renderEntries(entries);
      showStatus(entries.length ? '' : 'Todavía no hay nadie. El primer lugar está libre.');
    } catch {
      if (currentLoad === loadNumber) showStatus('No se pudo cargar el ranking.', true);
    }
  }

  async function submit(): Promise<void> {
    if (!finishedGuesses || submitButton.disabled) return;
    const apodo = parseNickname(nicknameField.value);
    formError.textContent = apodo ? '' : NICKNAME_REJECTED;
    if (!apodo) {
      nicknameField.focus();
      return;
    }
    submitButton.disabled = true;
    // Saved before sending: if the answer is lost, trying again does not create a second result.
    player.apodo = apodo;
    savePlayer(player);
    try {
      const response = await fetch(API_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dia: day, jugador: player.jugador, apodo, intentos: finishedGuesses }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const body = (await response.json()) as Partial<RankingEntry> & { puesto?: number; error?: string };
      if (!response.ok || body.puntos === undefined || !body.apodo) {
        formError.textContent = ERROR_TEXTS[body.error ?? ''] ?? 'No se pudo guardar. Vuelve a intentarlo.';
        return;
      }
      Object.assign(player, { dia: day, apodo: body.apodo, puntos: body.puntos, puesto: body.puesto });
      savePlayer(player);
      renderOwn();
      await load();
    } catch {
      formError.textContent = 'No se pudo guardar. Revisa tu conexión y vuelve a intentarlo.';
    } finally {
      submitButton.disabled = false;
    }
  }

  form.noValidate = true;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void submit();
  });
  retryButton.addEventListener('click', () => void load());

  return {
    show(guesses) {
      finishedGuesses = guesses;
      renderOwn();
      void load();
    },
  };
}
