// The game: the cover, five photos with a pin for each and, at the end, the album of the day and the ranking. The page
// is in adivina.astro.
import guessData from '../data/adivina-escenas.json';
import { dayNumber, MAX_POINTS, pointsForDistance, roundIndexForDay } from '../domain/guess/scoring';
import { requireElement } from '../viewer/core/dom';
import type { LatLng } from '../viewer/data/points-model';
import { distanceInMeters } from '../viewer/map/game-coordinates';
import { installThemeToggle } from '../viewer/ui/theme-toggle';
import { installToast, showToast } from '../viewer/ui/toast';
import { formatDistance, formatNumber } from './format';
import { createGuessMap, type GuessPair } from './guess-map';
import { createRankingPanel } from './ranking-panel';
import { loadGuesses, saveGuesses } from './round-storage';

type Scene = (typeof guessData.tandas)[number][number];
/** The photos are Rockstar's: they live on Cloudflare, never in the repository (D-30). */
const PHOTOS_BASE_URL = 'https://leonidario-adivina.paul-ayala023.workers.dev/v1/';
type Tab = 'laminas' | 'ranking';

const page = requireElement('#adivina');
const photo = requireElement<HTMLImageElement>('#adivina-foto');
const photoButton = requireElement<HTMLButtonElement>('#adivina-ampliar');
const photoError = requireElement('#adivina-foto-error');
const enlargedPhoto = requireElement<HTMLImageElement>('#adivina-foto-grande');
const enlargedDialog = requireElement<HTMLDialogElement>('#adivina-ampliada');
const hint = requireElement('#adivina-pista');
const confirmButton = requireElement<HTMLButtonElement>('#adivina-confirmar');
const nextButton = requireElement<HTMLButtonElement>('#adivina-siguiente');
const finalTitle = requireElement('#adivina-final-titulo');

// ?tanda=2 opens a specific round, without saving it or sending it to the ranking: to practise and to record videos.
const requestedRound = Number(new URLSearchParams(location.search).get('tanda'));
const isPractice = Number.isInteger(requestedRound) && requestedRound >= 1 && requestedRound <= guessData.tandas.length;
const today = dayNumber(new Date());
const roundIndex = isPractice ? requestedRound - 1 : roundIndexForDay(today, guessData.tandas.length);
const scenes: readonly Scene[] = guessData.tandas[roundIndex] ?? [];
const guesses: LatLng[] = isPractice ? [] : loadGuesses(today).slice(0, scenes.length);

const answerOf = (scene: Scene): LatLng => scene.posicion as LatLng;
const played = (): { scene: Scene; guess: LatLng; meters: number }[] =>
  guesses.flatMap((guess, index) => {
    const scene = scenes[index];
    return scene ? [{ scene, guess, meters: distanceInMeters(guess, answerOf(scene)) }] : [];
  });
const totalPoints = (): number => played().reduce((sum, { meters }) => sum + pointsForDistance(meters), 0);
const isFinished = (): boolean => guesses.length >= scenes.length;
const photoUrl = (scene: Scene): string => `${PHOTOS_BASE_URL}${scene.id}.webp`;
const pairOf = ({ scene, guess }: { scene: Scene; guess: LatLng }): GuessPair => ({
  guess,
  answer: answerOf(scene),
  zone: scene.zona,
  photoUrl: photoUrl(scene),
});

let pendingGuess: LatLng | undefined;
const guessMap = createGuessMap(
  requireElement('#adivina-mapa'),
  guessData.rotulos as [string, number, number][],
  (position) => {
    pendingGuess = position;
    hint.hidden = true;
    confirmButton.hidden = false;
  },
);
const ranking = createRankingPanel(today);

function showPhase(phase: 'portada' | 'jugando' | 'respuesta' | 'final', zone?: string): void {
  page.dataset['fase'] = phase;
  if (zone) page.dataset['zona'] = zone;
  else delete page.dataset['zona'];
  requireElement('#adivina-hoja').scrollTop = 0;
}

function createImage(scene: Scene): HTMLImageElement {
  const image = document.createElement('img');
  image.src = photoUrl(scene);
  image.alt = '';
  return image;
}

/** One slot per photo: empty until it is guessed, then a sticker with the photo in the colour of its zone. */
function renderSlots(): void {
  requireElement('#adivina-casillas').replaceChildren(
    ...scenes.map((scene, index) => {
      const slot = document.createElement('li');
      const sticker = document.createElement('span');
      sticker.className = 'lamina';
      if (index < guesses.length) {
        sticker.classList.add('es-pegada');
        if (index === guesses.length - 1 && page.dataset['fase'] === 'respuesta') sticker.classList.add('pegando');
        slot.dataset['zona'] = scene.zona;
        const image = createImage(scene);
        image.alt = `Foto ${index + 1}, pegada`;
        sticker.append(image);
      } else {
        const number = document.createElement('span');
        number.className = 'lamina-num';
        number.textContent = String(index + 1);
        sticker.append(number);
        if (index === guesses.length) slot.setAttribute('aria-current', 'step');
      }
      slot.append(sticker);
      return slot;
    }),
  );
}

function showCover(): void {
  showPhase('portada');
  requireElement('#adivina-collage').replaceChildren(
    ...scenes.slice(0, 3).map((scene) => {
      const sheet = document.createElement('span');
      sheet.append(createImage(scene));
      return sheet;
    }),
  );
  requireElement('#adivina-empezar').textContent = isFinished()
    ? 'Ver mi resultado'
    : guesses.length
      ? 'Seguir jugando'
      : 'Jugar las de hoy';
}

function showScene(): void {
  const scene = scenes[guesses.length];
  if (!scene) {
    showFinal('laminas');
    return;
  }
  pendingGuess = undefined;
  photoError.hidden = true;
  photoButton.hidden = false;
  photo.width = scene.ancho;
  photo.height = scene.alto;
  photo.alt = `Foto ${guesses.length + 1} de ${scenes.length}: un lugar de Leonida`;
  photo.src = photoUrl(scene);
  enlargedPhoto.src = photoUrl(scene);
  hint.hidden = false;
  confirmButton.hidden = true;
  showPhase('jugando');
  renderSlots();
  guessMap.startGuess();
  const nextScene = scenes[guesses.length + 1];
  if (nextScene) new Image().src = photoUrl(nextScene);
}

function confirmGuess(): void {
  const scene = scenes[guesses.length];
  if (!scene || !pendingGuess) return;
  const guess = pendingGuess;
  guesses.push(guess);
  if (!isPractice) saveGuesses(today, guesses, totalPoints());
  const meters = distanceInMeters(guess, answerOf(scene));
  requireElement('#adivina-distancia').textContent = formatDistance(meters);
  requireElement('#adivina-ganados').textContent = `+${formatNumber(pointsForDistance(meters))}`;
  requireElement('#adivina-nombre').textContent = scene.nombre;
  requireElement('#adivina-lugar').textContent = scene.lugar;
  const realLink = requireElement<HTMLAnchorElement>('#adivina-real');
  realLink.textContent = scene.real;
  realLink.href = `https://www.google.com/maps?q=${scene.realPosicion.join(',')}`;
  const nearbyLink = requireElement<HTMLAnchorElement>('#adivina-cerca');
  nearbyLink.textContent = `${scene.cerca.tipo}, a ${formatDistance(scene.cerca.metros)}`;
  nearbyLink.href = `/?punto=${encodeURIComponent(scene.cerca.id)}`;
  nextButton.textContent = isFinished() ? 'Ver mi resultado' : 'Siguiente foto';
  showPhase('respuesta', scene.zona);
  renderSlots();
  guessMap.reveal(pairOf({ scene, guess }));
  nextButton.focus({ preventScroll: true });
}

function renderAlbum(): void {
  requireElement('#adivina-album').replaceChildren(
    ...played().map(({ scene, meters }) => {
      const item = document.createElement('li');
      item.dataset['zona'] = scene.zona;
      const sticker = document.createElement('span');
      sticker.className = 'lamina es-pegada';
      const distance = document.createElement('span');
      distance.className = 'lamina-num';
      distance.textContent = formatDistance(meters);
      const name = document.createElement('span');
      name.className = 'lamina-nombre';
      name.textContent = scene.nombre;
      sticker.append(createImage(scene), distance, name);
      item.append(sticker);
      return item;
    }),
  );
}

function selectTab(tab: Tab): void {
  for (const name of ['laminas', 'ranking'] as const) {
    const button = requireElement(`#adivina-tab-${name}`);
    button.setAttribute('aria-selected', String(name === tab));
    button.tabIndex = name === tab ? 0 : -1;
    requireElement(`#adivina-panel-${name}`).hidden = name !== tab;
  }
  if (tab === 'ranking') ranking.show(isFinished() && !isPractice ? guesses : null);
}

/** The end of the round, or only the ranking if today's round is not finished: then the map gives nothing away. */
function showFinal(tab: Tab): void {
  const finished = isFinished();
  showPhase('final', 'leonida');
  finalTitle.textContent = finished ? 'Tu resultado' : 'Ranking de hoy';
  requireElement('#adivina-marcador-final').hidden = !finished;
  requireElement('#adivina-pestanas').hidden = !finished;
  requireElement('#adivina-jugar-ranking').hidden = finished;
  requireElement('#adivina-total').textContent = formatNumber(totalPoints());
  renderAlbum();
  const otherRound = ((roundIndex + 1) % guessData.tandas.length) + 1;
  requireElement<HTMLAnchorElement>('#adivina-otra').href = `?tanda=${otherRound}`;
  selectTab(tab);
  guessMap.revealAll(finished ? played().map(pairOf) : []);
  finalTitle.focus({ preventScroll: true });
}

/** The result without the names or the photos, so it does not give the answers away. */
async function shareResult(): Promise<void> {
  const distances = played()
    .map(({ meters }) => formatDistance(meters))
    .join(' / ');
  const text = `Hice ${formatNumber(totalPoints())} de ${formatNumber(scenes.length * MAX_POINTS)} puntos adivinando lugares de GTA 6.\nQuedé a ${distances}.`;
  const url = `${location.origin}/adivina`;
  if ('share' in navigator) {
    try {
      await navigator.share({ text, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return; // the person closed the share menu
    }
  }
  const wasCopied = await navigator.clipboard.writeText(`${text}\n${url}`).then(
    () => true,
    () => false,
  );
  showToast(wasCopied ? 'Resultado copiado' : 'No se pudo copiar el resultado');
}

photo.addEventListener('error', () => {
  photoButton.hidden = true;
  photoError.hidden = false;
});
requireElement('#adivina-reintentar').addEventListener('click', () => {
  photoError.hidden = true;
  photoButton.hidden = false;
  photo.src = `${photo.src.split('?')[0] ?? ''}?r=${Date.now()}`;
});
photoButton.addEventListener('click', () => {
  enlargedDialog.showModal();
  // Upright, the photo is wider than the screen: it opens at its centre and is dragged sideways.
  const frame = requireElement('#adivina-ampliada-marco');
  frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2;
});
enlargedDialog.addEventListener('click', () => {
  enlargedDialog.close();
});
requireElement('#adivina-empezar').addEventListener('click', showScene);
requireElement('#adivina-jugar-ranking').addEventListener('click', showScene);
requireElement('#adivina-ver-ranking').addEventListener('click', () => {
  showFinal('ranking');
});
confirmButton.addEventListener('click', confirmGuess);
nextButton.addEventListener('click', showScene);
requireElement('#adivina-compartir').addEventListener('click', () => void shareResult());
requireElement('#adivina-pestanas').addEventListener('click', (event) => {
  const tab = (event.target as Element).closest('[role="tab"]');
  if (tab) selectTab(tab.id === 'adivina-tab-ranking' ? 'ranking' : 'laminas');
});
requireElement('#adivina-pestanas').addEventListener('keydown', (event) => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  const other = requireElement('#adivina-panel-laminas').hidden ? 'laminas' : 'ranking';
  selectTab(other);
  requireElement(`#adivina-tab-${other}`).focus();
});
new ResizeObserver(() => {
  guessMap.refreshSize();
}).observe(requireElement('#adivina-mapa'));

installThemeToggle();
installToast();
// The practice rounds and a round halfway through go straight to the photo.
if (isPractice || (guesses.length > 0 && !isFinished())) showScene();
else showCover();
