// A point's card as it is drawn: its data, its note and mission stickers face down. What its buttons do is in
// point-actions.ts.
import { findElement, requireElement } from '../core/dom';
import { escapeHtml, safeHttpsUrl } from '../core/html';
import { padTwoDigits } from '../core/format';
import { getCategory, getZone, isCollectible, LEONIDA_ZONE_ID, noteOf } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { areNoteTextsPending, hasAllNoteTexts, requestNoteTexts } from '../data/note-texts';
import { allPointsIn, isFaceDown, routeStopNumber, viewerState } from '../state/viewer-state';
import { renderIcon } from '../ui/icons';
import { findNextRouteStop } from './route-stops';
import { findNextMissingNear } from './missing-nearby';
import { renderNoteBody } from './note-html';
import { renderSticker } from '../stickers/sticker-html';
import { text } from '../core/i18n';

const cardElement = requireElement('#ficha');

const backButton = (zoneName: string): string =>
  `<button class="ficha-volver" type="button" data-accion="volver">${renderIcon('arrow-left')} ${escapeHtml(text.card.backToZone(zoneName))}</button>`;

const sourceLink = (point: MapPoint): string =>
  `<a href="${safeHttpsUrl(point.source.url)}" target="_blank" rel="noopener">${escapeHtml(point.source.name)}</a>`;

/**
 * The source's note, which usually says how to find it: it goes above the button, and who wrote it below. Translated (D-24, stage 3), it says so and keeps the English original one tap away: the
 * translation is automatic and the original is what the source wrote. The notes arrive after the points: until then
 * the note waits, so it does not show in English and switch while someone reads it.
 */
function renderNote(point: MapPoint): string {
  if (point.textIndex < 0) return '';
  const note = noteOf(point);
  if (!note?.isTranslation && areNoteTextsPending()) return renderNoteStatus(text.card.noteLoading);
  if (!note) return renderNoteStatus(text.card.noteFailed, `${text.card.source}: ${sourceLink(point)}`);
  if (!note.isTranslation) {
    return `<div class="ficha-nota"><div class="ficha-nota-texto" lang="en">${renderNoteBody(note.text)}</div>${renderNoteCredit(text.card.noteCredit(sourceLink(point)))}</div>`;
  }
  return `<div class="ficha-nota"><div class="ficha-nota-texto">${renderNoteBody(note.text)}</div>${renderNoteCredit(text.card.translatedNoteCredit(sourceLink(point)))}${renderOriginalNote(note.originalText)}</div>`;
}

const renderNoteCredit = (creditHtml: string): string => `<p class="ficha-nota-credito">${creditHtml}</p>`;

const renderNoteStatus = (message: string, creditHtml = ''): string =>
  `<div class="ficha-nota"><p>${message}</p>${creditHtml ? renderNoteCredit(creditHtml) : ''}</div>`;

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

/** "Tipo: Flamenco de cocaína" under "Flamencos de cocaína" says nothing: a type shows if its category has several. */
const typeTellsPointsApart = (point: MapPoint): boolean =>
  allPointsIn(LEONIDA_ZONE_ID, point.categoryId).some((other) => other.type !== point.type);

/** Definition-list rows of the card: [term, already-escaped HTML]. */
function cardDetails(point: MapPoint, collectible: boolean, stuck: boolean): [string, string][] {
  const category = getCategory(point.categoryId);
  const inspiredBy = point.realWorldEquivalent ? (point.realWorldEquivalent.split(',')[0] ?? '') : '';
  const unstickButton = `${text.card.stuck} <button class="ficha-despegar" type="button" data-accion="despegar">${text.card.unstick}</button>`;
  const rows: ([string, string] | null)[] = [
    [text.card.category, escapeHtml(category.name)],
    point.type && typeTellsPointsApart(point) ? [text.card.type, escapeHtml(point.type)] : null,
    point.area ? [text.card.area, escapeHtml(point.area)] : null,
    inspiredBy ? [text.card.inspiredBy, escapeHtml(inspiredBy)] : null,
    collectible && stuck ? [text.card.inYourAlbum, unstickButton] : null,
    point.unverified ? [text.card.unverified, text.card.unverifiedDetail] : null,
    point.isMission ? [text.card.missions, text.card.missionsDetail] : null,
    point.ultimateEditionOnly ? [text.card.edition, text.card.ultimateEditionDetail] : null,
    // With a note, its credit already names and links the source.
    point.textIndex < 0 ? [text.card.source, sourceLink(point)] : null,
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
    ${renderNote(point)}
    ${actionsHtml}`;
  completeNoteWhenTextsArrive(point);
}
