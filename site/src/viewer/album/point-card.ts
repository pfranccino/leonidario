// A point's card: opening it, sticking or removing the sticker, sharing it and showing mission stickers face down.
import { findElement, requireElement } from '../core/dom';
import { escapeHtml, safeHttpsUrl } from '../core/html';
import { padTwoDigits } from '../core/format';
import { replayAnimation } from '../core/animation';
import { sideBySideLayoutQuery } from '../core/media-queries';
import {
  catalog,
  getCategory,
  getPoint,
  getZone,
  isCollectible,
  noteOf,
  resolveCurrentId,
} from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { areNoteTextsPending, hasAllNoteTexts, requestNoteTexts } from '../data/note-texts';
import { setSheetPosition } from '../layout/bottom-sheet';
import { equivalentZoom, flyTo, leafletMap } from '../map/map-view';
import { refreshPointMarker, refreshStuckMarkers, syncPointMarkers } from '../map/point-markers';
import { syncUrlWithView } from '../state/url-state';
import { isFaceDown, routeStopNumber, viewerState } from '../state/viewer-state';
import { renderIcon } from '../ui/icons';
import { showToast } from '../ui/toast';
import { renderAlbumPage } from './album-page';
import { findNextRouteStop } from './category-route';
import { findNextMissingNear } from './missing-nearby';
import { renderNoteBody } from './note-html';
import { announceStuck, recordSticker } from './stick-actions';
import { renderSticker } from './sticker-html';
import { text } from '../core/i18n';

const pageElement = requireElement('#pagina');
const cardElement = requireElement('#ficha');

const backButton = (zoneName: string): string =>
  `<button class="ficha-volver" type="button" data-accion="volver">${renderIcon('arrow-left')} ${escapeHtml(text.card.backToZone(zoneName))}</button>`;

/**
 * The source's note. Translated (D-24, stage 3), it says so and keeps the English original one tap away: the
 * translation is automatic and the original is what the source wrote. The notes arrive after the points: until then
 * the note waits, so it does not show in English and switch while someone reads it.
 */
function renderNote(point: MapPoint): string {
  if (point.textIndex < 0) return '';
  const note = noteOf(point);
  if (!note?.isTranslation && areNoteTextsPending()) return renderNoteStatus(text.card.noteLoading);
  if (!note) return renderNoteStatus(text.card.noteFailed);
  if (!note.isTranslation) {
    return `<div class="ficha-nota"><p class="ficha-nota-titulo">${escapeHtml(text.card.noteTitle(point.source.name))}</p><div class="ficha-nota-texto" lang="en">${renderNoteBody(note.text)}</div></div>`;
  }
  return `<div class="ficha-nota"><p class="ficha-nota-titulo">${escapeHtml(text.card.translatedNoteTitle(point.source.name))}</p><div class="ficha-nota-texto">${renderNoteBody(note.text)}</div>${renderOriginalNote(note.originalText)}</div>`;
}

const renderNoteStatus = (message: string): string =>
  `<div class="ficha-nota"><p class="ficha-nota-titulo">${message}</p></div>`;

const renderOriginalNote = (originalText: string | null): string =>
  originalText
    ? `
    <details class="ficha-nota-original"><summary>${text.card.showOriginal}</summary><div class="ficha-nota-texto" lang="en">${renderNoteBody(originalText)}</div></details>`
    : '';

/** Asks for the notes if any is missing and, as they arrive, changes only the note of the open card. */
function completeNoteWhenTextsArrive(point: MapPoint): void {
  if (point.textIndex < 0 || hasAllNoteTexts()) return;
  void requestNoteTexts(() => {
    if (viewerState.selectedPointId !== point.id || isFaceDown(point)) return;
    const noteElement = findElement('.ficha-nota', cardElement);
    if (noteElement) noteElement.outerHTML = renderNote(point);
  });
}

// Face-down sticker: the category and zone show, never the name or the note, until the person decides.
function renderFaceDownCard(point: MapPoint): void {
  const zone = getZone(point.zoneId);
  const category = getCategory(point.categoryId);
  cardElement.dataset['zona'] = point.zoneId;
  cardElement.innerHTML = `
    <div class="ficha-cabeza">${backButton(zone.name)}</div>
    <div class="ficha-cuerpo">
      <span class="lamina lamina--grande es-tapada" aria-hidden="true">${renderIcon('question')}</span>
      <div>
        <h2 class="ficha-nombre" id="ficha-nombre" tabindex="-1">${text.card.faceDownTitle}</h2>
        <p class="ficha-tapada-texto">${text.card.faceDownText}</p>
        <dl class="ficha-datos"><div><dt>${text.card.category}</dt><dd>${escapeHtml(category.name)}</dd></div><div><dt>${text.card.zone}</dt><dd>${escapeHtml(zone.name)}</dd></div></dl>
      </div>
    </div>
    <div class="ficha-acciones ficha-acciones--en-linea"><button class="boton boton-secundario" type="button" data-accion="revelar">${text.card.revealAnyway}</button></div>`;
}

// With the sticker stuck, the "La encontré" spot shows the next missing one nearby: an extra tap opens another sticker
// instead of removing the one you just stuck.
function renderActionAfterSticking(point: MapPoint): string {
  const nextStop = findNextRouteStop(point);
  const nextMissing = nextStop ?? findNextMissingNear(point);
  if (!nextMissing)
    return `<button class="boton boton-secundario" type="button" data-accion="volver">${text.card.backToPage}</button>`;
  return `<button class="boton boton-principal" type="button" data-accion="siguiente" data-punto-siguiente="${escapeHtml(nextMissing.id)}">
    ${nextStop ? text.route.goToStop(routeStopNumber(nextStop.id)) : text.card.nextMissingNearby}</button>`;
}

/** Definition-list rows of the card: [term, already-escaped HTML]. */
function cardDetails(point: MapPoint, collectible: boolean, stuck: boolean): [string, string][] {
  const category = getCategory(point.categoryId);
  const inspiredBy = point.realWorldEquivalent ? (point.realWorldEquivalent.split(',')[0] ?? '') : '';
  const sourceLink = `<a href="${safeHttpsUrl(point.source.url)}" target="_blank" rel="noopener">${escapeHtml(point.source.name)}</a>`;
  const unstickButton = `${text.card.stuck} <button class="ficha-despegar" type="button" data-accion="despegar">${text.card.unstick}</button>`;
  const rows: ([string, string] | null)[] = [
    [text.card.category, escapeHtml(category.name)],
    point.type && point.type !== category.name ? [text.card.type, escapeHtml(point.type)] : null,
    point.area ? [text.card.area, escapeHtml(point.area)] : null,
    inspiredBy ? [text.card.inspiredBy, escapeHtml(inspiredBy)] : null,
    collectible && stuck ? [text.card.inYourAlbum, unstickButton] : null,
    point.unverified ? [text.card.unverified, text.card.unverifiedDetail] : null,
    point.isMission ? [text.card.missions, text.card.missionsDetail] : null,
    point.ultimateEditionOnly ? [text.card.edition, text.card.ultimateEditionDetail] : null,
    [text.card.source, sourceLink],
  ];
  return rows.filter((row): row is [string, string] => row !== null);
}

export function renderPointCard(point: MapPoint): void {
  if (isFaceDown(point)) return renderFaceDownCard(point);
  const zone = getZone(point.zoneId);
  const collectible = isCollectible(point);
  const stuck = viewerState.stuckIds.has(point.id);
  cardElement.dataset['zona'] = point.zoneId;
  const detailsHtml = cardDetails(point, collectible, stuck)
    .map(([term, description]) => `<div><dt>${term}</dt><dd>${description}</dd></div>`)
    .join('');
  const hiddenNumber = collectible
    ? `<span class="visualmente-oculto">${text.card.hiddenNumber(padTwoDigits(point.number))}</span>`
    : '';
  const stickButton = `<button class="boton boton-principal" type="button" data-accion="pegar">${renderIcon('check')} ${text.card.foundIt}</button>`;
  const actionsHtml = collectible
    ? `<div class="ficha-acciones">${stuck ? renderActionAfterSticking(point) : stickButton}</div>`
    : `<p class="ficha-lugar">${text.card.placeNotSticker}</p>`;
  cardElement.innerHTML = `
    <div class="ficha-cabeza">
      ${backButton(zone.name)}
      <button class="boton-icono" type="button" data-accion="compartir" aria-label="${text.card.sharePoint}" title="${text.card.share}">${renderIcon('share-network')}</button>
    </div>
    <div class="ficha-cuerpo">
      ${renderSticker(point, { large: true })}
      <div>
        <h2 class="ficha-nombre" id="ficha-nombre" tabindex="-1">${hiddenNumber}${escapeHtml(point.name)}</h2>
        <dl class="ficha-datos">${detailsHtml}</dl>
      </div>
    </div>
    ${actionsHtml}
    ${renderNote(point)}`;
  completeNoteWhenTextsArrive(point);
}

const focusCardTitle = (): void => findElement('#ficha-nombre')?.focus({ preventScroll: true });
const flyToPoint = (point: MapPoint): void => flyTo(point.latLng, Math.max(leafletMap.getZoom(), equivalentZoom(3)));

export function selectPoint(requestedId: string, { moveFocus = true } = {}): void {
  const pointId = resolveCurrentId(requestedId);
  const point = catalog.pointsById.get(pointId);
  if (!point) return;
  const previouslySelectedId = viewerState.selectedPointId;
  viewerState.selectedPointId = pointId;
  viewerState.zoneId = point.zoneId;
  if (!sideBySideLayoutQuery.matches && viewerState.sheetPosition === 'minima') setSheetPosition('asomada');
  renderAlbumPage();
  pageElement.scrollTop = 0;
  syncPointMarkers();
  if (previouslySelectedId && previouslySelectedId !== pointId) refreshPointMarker(getPoint(previouslySelectedId));
  // Face down, where it is is not shown either: the location can also tell the story.
  if (!isFaceDown(point)) {
    refreshPointMarker(point);
    flyToPoint(point);
  }
  syncUrlWithView();
  if (moveFocus) focusCardTitle();
}

export function revealMission(point: MapPoint): void {
  viewerState.revealedMissionIds.add(point.id);
  renderAlbumPage();
  syncPointMarkers();
  refreshPointMarker(point);
  flyToPoint(point);
  focusCardTitle();
}

export function closePointCard(): void {
  const closedPointId = viewerState.selectedPointId;
  viewerState.selectedPointId = null;
  renderAlbumPage();
  syncPointMarkers();
  if (closedPointId) {
    refreshPointMarker(getPoint(closedPointId));
    findElement(`.casillero[data-punto="${CSS.escape(closedPointId)}"]`)?.focus({ preventScroll: false });
  }
  syncUrlWithView();
}

export function stickPoint(point: MapPoint): void {
  recordSticker(point, true);
  renderAlbumPage({ bounceCounter: true });
  replayAnimation(findElement('.ficha .lamina--grande'), 'pegando');
  refreshStuckMarkers([point], { justStuck: true });
  findElement('.ficha-acciones .boton')?.focus({ preventScroll: true });
  announceStuck(point, () => unstickPoint(point, { undoing: true }));
}

export function unstickPoint(point: MapPoint, { undoing = false } = {}): void {
  recordSticker(point, false);
  renderAlbumPage();
  refreshStuckMarkers([point]);
  findElement('[data-accion="pegar"]')?.focus({ preventScroll: true });
  showToast(undoing ? text.card.undoneToast : text.card.unstuckToast);
}

export async function sharePoint(point: MapPoint): Promise<void> {
  const url = `${location.href.split(/[?#]/)[0]}?punto=${encodeURIComponent(point.id)}`;
  const categoryName = getCategory(point.categoryId).name;
  const zoneName = getZone(point.zoneId).name;
  const shareText = isCollectible(point)
    ? text.card.shareSticker(categoryName, padTwoDigits(point.number), zoneName, point.name)
    : text.card.sharePlace(point.name, zoneName);
  if ('share' in navigator) {
    try {
      await navigator.share({ title: `${point.name} | Leonidario`, text: shareText, url });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return; // the person closed the share menu
      // If the system does not allow sharing, the link is copied.
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast(text.card.linkCopied);
  } catch {
    showToast(text.card.linkCopyFailed);
  }
}
