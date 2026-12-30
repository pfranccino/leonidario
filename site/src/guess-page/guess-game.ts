// The game: the cover with the rounds, five photos with a pin for each and, at the end, the album of the round and its
// ranking. The page is in GuessPage.astro.
import guessMapLabels from '../data/adivina-rotulos.json';
import {
  isRoundNumber,
  PHOTOS_PER_ROUND,
  ROUND_COUNT,
  type GuessAnswer,
  type GuessPhoto,
} from '../domain/guess/rounds';
import { MAX_POINTS, pointsForDistance } from '../domain/guess/scoring';
import { requireElement } from '../viewer/core/dom';
import { locale, pagePath, text } from '../viewer/core/i18n';
import type { LatLng } from '../viewer/data/points-model';
import { distanceInMeters } from '../viewer/map/game-coordinates';
import { installThemeToggle } from '../viewer/ui/theme-toggle';
import { installToast, showToast } from '../viewer/ui/toast';
import { formatDistance, formatNumber } from './format';
import { createGuessMap, type GuessPair } from './guess-map';
import { createRankingPanel } from './ranking-panel';
import { loadRound, saveRound } from './round-storage';
import { requestAnswer, requestPhotos } from './rounds-api';

/** The photos are Rockstar's: they live on Cloudflare, never in the repository (D-30). */
const PHOTOS_BASE_URL = 'https://leonidario-adivina.paul-ayala023.workers.dev/v2/';
const MAX_ROUND_POINTS = PHOTOS_PER_ROUND * MAX_POINTS;
const ALL_ROUNDS = Array.from({ length: ROUND_COUNT }, (_, index) => index + 1);
type Tab = 'laminas' | 'ranking';
const messages = text.game.play;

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
const nextRoundButton = requireElement<HTMLButtonElement>('#adivina-siguiente-tanda');

let round = 1;
let photos: readonly GuessPhoto[] = [];
let guesses: LatLng[] = [];
/** One for each guess: the server only gives it in exchange. */
let answers: GuessAnswer[] = [];
/** Playing again a finished round: nothing is saved and it does not enter the ranking. */
let isPractice = false;

interface PlayedPhoto {
  photo: GuessPhoto;
  guess: LatLng;
  answer: GuessAnswer;
  meters: number;
}
const played = (): PlayedPhoto[] =>
  guesses.flatMap((guess, index) => {
    const [photo, answer] = [photos[index], answers[index]];
    return photo && answer ? [{ photo, guess, answer, meters: distanceInMeters(guess, answer.posicion) }] : [];
  });
const totalPoints = (): number => played().reduce((sum, { meters }) => sum + pointsForDistance(meters), 0);
const isFinished = (): boolean => guesses.length >= PHOTOS_PER_ROUND;
const isRoundFinished = (number: number): boolean => loadRound(number)?.intentos.length === PHOTOS_PER_ROUND;
/** The next one without finishing, starting over after the last; undefined if there are none. */
const nextRound = (): number | undefined =>
  [...ALL_ROUNDS.slice(round), ...ALL_ROUNDS.slice(0, round - 1)].find((number) => !isRoundFinished(number));
/** In English, the name the source gives it. */
const nameOf = (answer: GuessAnswer): string => (locale === 'en' ? answer.en.nombre : answer.nombre);
const playLabel = (): string => (guesses.length ? messages.continueRound : messages.playRound)(round);
const photoUrl = (photo: GuessPhoto): string => `${PHOTOS_BASE_URL}${photo.id}.webp`;
const pairOf = ({ photo, guess, answer }: PlayedPhoto): GuessPair => ({
  guess,
  answer: answer.posicion,
  zone: answer.zona,
  photoUrl: photoUrl(photo),
});

let pendingGuess: LatLng | undefined;
const guessMap = createGuessMap(
  requireElement('#adivina-mapa'),
  guessMapLabels as [string, number, number][],
  (position) => {
    pendingGuess = position;
    hint.hidden = true;
    confirmButton.hidden = false;
  },
);
const ranking = createRankingPanel();

const help = requireElement('#adivina-ayuda');
const helpButton = requireElement('#adivina-ayuda-boton');
function toggleHelp(isOpen: boolean): void {
  help.hidden = !isOpen;
  helpButton.setAttribute('aria-expanded', String(isOpen));
}

/** Grows with each round asked for and each change of screen: a round that arrives late does not open. */
let latestPlay = 0;

function showPhase(phase: 'portada' | 'jugando' | 'respuesta' | 'final', zone?: string): void {
  latestPlay++;
  page.dataset['fase'] = phase;
  if (zone) page.dataset['zona'] = zone;
  else delete page.dataset['zona'];
  requireElement('#adivina-hoja').scrollTop = 0;
}

function createImage(photo: GuessPhoto): HTMLImageElement {
  const image = document.createElement('img');
  image.src = photoUrl(photo);
  image.alt = '';
  return image;
}

/** One slot per photo: empty until it is guessed, then a sticker with the photo in the colour of its zone. */
function renderSlots(): void {
  requireElement('#adivina-casillas').replaceChildren(
    ...photos.map((slotPhoto, index) => {
      const slot = document.createElement('li');
      const sticker = document.createElement('span');
      sticker.className = 'lamina';
      const answer = answers[index];
      if (answer) {
        sticker.classList.add('es-pegada');
        if (index === guesses.length - 1 && page.dataset['fase'] === 'respuesta') sticker.classList.add('pegando');
        slot.dataset['zona'] = answer.zona;
        const image = createImage(slotPhoto);
        image.alt = messages.stuckPhoto(index + 1);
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

/** The photos of the round are asked for once; the ones already begun bring them saved. */
async function loadPhotos(): Promise<boolean> {
  const requested = round;
  if (photos.length) return true;
  try {
    const received = await requestPhotos(requested);
    if (requested !== round) return false;
    photos = received;
    return true;
  } catch {
    return false;
  }
}

function selectRound(number: number): void {
  const saved = loadRound(number);
  round = number;
  isPractice = false;
  photos = saved?.fotos ?? [];
  guesses = saved?.intentos ?? [];
  answers = saved?.respuestas ?? [];
}

/** The address follows the round being played, so a reload comes back to it. */
function showInAddress(search: string): void {
  history.replaceState(null, '', `${location.pathname}${search}`);
  // The other language opens the same round.
  for (const link of document.querySelectorAll<HTMLAnchorElement>('.idioma')) link.search = search;
}

function renderRoundPicker(): void {
  for (const number of ALL_ROUNDS) {
    const tile = requireElement<HTMLAnchorElement>(`#adivina-tanda-${number}`);
    const saved = loadRound(number);
    const isDone = saved?.intentos.length === PHOTOS_PER_ROUND;
    const state = !saved
      ? ''
      : isDone
        ? formatNumber(saved.puntos)
        : messages.photosPlayed(saved.intentos.length, PHOTOS_PER_ROUND);
    tile.classList.toggle('es-pegada', isDone);
    requireElement(`#adivina-tanda-${number} .adivina-tanda-estado`).textContent = state;
    const describe = isDone ? messages.tileWithPoints : messages.tileHalfPlayed;
    tile.setAttribute('aria-label', saved ? describe(number, state) : messages.roundName(number));
  }
}

function renderCollage(): void {
  requireElement('#adivina-collage').replaceChildren(
    ...[0, 1, 2].map((index) => {
      const sheet = document.createElement('span');
      const sheetPhoto = photos[index];
      if (sheetPhoto) sheet.append(createImage(sheetPhoto));
      return sheet;
    }),
  );
}

function showCover(): void {
  selectRound(round);
  showPhase('portada');
  requireElement('#adivina-empezar').textContent = isFinished() ? messages.seeResult : playLabel();
  requireElement('#adivina-ver-ranking').textContent = messages.rankingOf(round);
  renderRoundPicker();
  renderCollage();
  void loadPhotos().then((areLoaded) => {
    if (areLoaded && page.dataset['fase'] === 'portada') renderCollage();
  });
}

/** Opens the round where it was left: the next photo, or its result. */
async function playRound(): Promise<void> {
  const play = ++latestPlay;
  const areLoaded = await loadPhotos();
  if (play !== latestPlay) return;
  if (!areLoaded) {
    showToast(messages.roundFailed);
    return;
  }
  showInAddress(`?tanda=${round}`);
  showScene();
}

function showScene(): void {
  const current = photos[guesses.length];
  if (!current) {
    showFinal('laminas');
    return;
  }
  pendingGuess = undefined;
  photoError.hidden = true;
  photoButton.hidden = false;
  photo.width = current.ancho;
  photo.height = current.alto;
  photo.alt = messages.photoAlt(guesses.length + 1, PHOTOS_PER_ROUND);
  photo.src = photoUrl(current);
  enlargedPhoto.src = photoUrl(current);
  hint.hidden = false;
  confirmButton.hidden = true;
  showPhase('jugando');
  // How the map works, until the first answer; the button on the map brings it back.
  toggleHelp(!guesses.length && !ALL_ROUNDS.some((number) => loadRound(number)));
  renderSlots();
  guessMap.startGuess();
  const next = photos[guesses.length + 1];
  if (next) new Image().src = photoUrl(next);
}

async function confirmGuess(): Promise<void> {
  if (!pendingGuess || confirmButton.disabled) return;
  const guess = pendingGuess;
  confirmButton.disabled = true;
  guessMap.acceptGuesses(false);
  try {
    const answer = await requestAnswer(round, guesses.length, guess);
    guesses.push(guess);
    answers.push(answer);
  } catch {
    guessMap.acceptGuesses(true);
    showToast(messages.answerFailed);
    return;
  } finally {
    confirmButton.disabled = false;
  }
  const progress = { fotos: [...photos], intentos: guesses, respuestas: answers, puntos: totalPoints() };
  if (!isPractice && !saveRound(round, progress) && loadRound(round)) {
    // Another tab is ahead in this round: it goes on from there.
    selectRound(round);
    showScene();
    return;
  }
  showAnswer();
}

function showAnswer(): void {
  const last = played().at(-1);
  if (!last) return;
  const { answer, meters } = last;
  requireElement('#adivina-distancia').textContent = formatDistance(meters);
  requireElement('#adivina-ganados').textContent = `+${formatNumber(pointsForDistance(meters))}`;
  requireElement('#adivina-nombre').textContent = nameOf(answer);
  requireElement('#adivina-lugar').textContent = answer.lugar;
  const realLink = requireElement<HTMLAnchorElement>('#adivina-real');
  realLink.textContent = answer.real;
  realLink.href = `https://www.google.com/maps?q=${answer.realPosicion.join(',')}`;
  const nearbyLink = requireElement<HTMLAnchorElement>('#adivina-cerca');
  const nearbyType = locale === 'en' ? answer.en.tipo : answer.cerca.tipo;
  nearbyLink.textContent = messages.nearbyPlace(nearbyType, formatDistance(answer.cerca.metros));
  nearbyLink.href = `${pagePath('/')}?punto=${encodeURIComponent(answer.cerca.id)}`;
  nextButton.textContent = isFinished() ? messages.seeResult : messages.nextPhoto;
  showPhase('respuesta', answer.zona);
  renderSlots();
  guessMap.reveal(pairOf(last));
  nextButton.focus({ preventScroll: true });
}

function renderAlbum(): void {
  requireElement('#adivina-album').replaceChildren(
    ...played().map(({ photo: playedPhoto, answer, meters }) => {
      const item = document.createElement('li');
      item.dataset['zona'] = answer.zona;
      const sticker = document.createElement('span');
      sticker.className = 'lamina es-pegada';
      const distance = document.createElement('span');
      distance.className = 'lamina-num';
      distance.textContent = formatDistance(meters);
      const name = document.createElement('span');
      name.className = 'lamina-nombre';
      name.textContent = nameOf(answer);
      sticker.append(createImage(playedPhoto), distance, name);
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
  if (tab === 'ranking') ranking.show(round, isFinished() && !isPractice ? guesses : null);
}

/** The end of the round, or only the ranking if the round is not finished: then the map gives nothing away. */
function showFinal(tab: Tab): void {
  const finished = isFinished();
  showPhase('final', 'leonida');
  finalTitle.textContent = !finished
    ? messages.rankingTitle(round)
    : isPractice
      ? messages.practice
      : messages.roundName(round);
  requireElement('#adivina-marcador-final').hidden = !finished;
  requireElement('#adivina-pestanas').hidden = !finished;
  requireElement('#adivina-jugar-ranking').hidden = finished;
  requireElement('#adivina-total').textContent = formatNumber(totalPoints());
  renderAlbum();
  requireElement('#adivina-jugar-ranking').textContent = playLabel();
  requireElement('#adivina-compartir').hidden = isPractice;
  requireElement('#adivina-repetir').hidden = !finished;
  const next = finished ? nextRound() : undefined;
  nextRoundButton.hidden = next === undefined;
  nextRoundButton.textContent = messages.playRound(next ?? round);
  selectTab(tab);
  guessMap.revealAll(finished ? played().map(pairOf) : []);
  finalTitle.focus({ preventScroll: true });
}

/** The result without the names or the photos, so it does not give the answers away. */
async function shareResult(): Promise<void> {
  const distances = played()
    .map(({ meters }) => formatDistance(meters))
    .join(' / ');
  const total = formatNumber(MAX_ROUND_POINTS);
  const result = messages.shareText(formatNumber(totalPoints()), total, round, distances);
  const url = `${location.origin}${pagePath('/adivina')}?tanda=${round}`;
  if ('share' in navigator) {
    try {
      await navigator.share({ text: result, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return; // the person closed the share menu
    }
  }
  const wasCopied = await navigator.clipboard.writeText(`${result}\n${url}`).then(
    () => true,
    () => false,
  );
  showToast(wasCopied ? messages.copied : messages.copyFailed);
}

photo.addEventListener('error', () => {
  photoButton.hidden = true;
  photoError.hidden = false;
});
requireElement('#adivina-reintentar').addEventListener('click', () => {
  photoError.hidden = true;
  photoButton.hidden = false;
  photo.src = `${photo.src.split('?')[0] ?? ''}?r=${Date.now()}`;
  enlargedPhoto.src = photo.src;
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
requireElement('#adivina-empezar').addEventListener('click', () => void playRound());
requireElement('#adivina-jugar-ranking').addEventListener('click', () => void playRound());
requireElement('#adivina-tandas').addEventListener('click', (event) => {
  const tile = (event.target as Element).closest<HTMLAnchorElement>('a');
  if (!tile || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  selectRound(Number(tile.dataset['tanda']));
  void playRound();
});
nextRoundButton.addEventListener('click', () => {
  selectRound(nextRound() ?? round);
  void playRound();
});
requireElement('#adivina-repetir').addEventListener('click', () => {
  isPractice = true;
  guesses = [];
  answers = [];
  showScene();
});
requireElement('#adivina-todas').addEventListener('click', () => {
  showInAddress('');
  showCover();
});
requireElement('#adivina-ver-ranking').addEventListener('click', () => {
  showFinal('ranking');
});
helpButton.addEventListener('click', () => toggleHelp(Boolean(help.hidden)));
requireElement('#adivina-ayuda-cerrar').addEventListener('click', () => {
  toggleHelp(false);
  helpButton.focus();
});
confirmButton.addEventListener('click', () => void confirmGuess());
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
// ?tanda=3 opens that round: the cover if it is new, and straight to where it was if it was already begun.
const requestedRound = Number(new URLSearchParams(location.search).get('tanda'));
const isRequested = isRoundNumber(requestedRound);
if (isRequested) showInAddress(`?tanda=${requestedRound}`);
selectRound(isRequested ? requestedRound : (ALL_ROUNDS.find((number) => !isRoundFinished(number)) ?? ROUND_COUNT));
if (isRequested && guesses.length) showScene();
else showCover();
