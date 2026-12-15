// A point's card: opening it, sticking or removing the sticker, sharing it and showing mission stickers face down.
import { findElement, requireElement } from '../core/dom';
import { escapeHtml, safeHttpsUrl } from '../core/html';
import { padTwoDigits } from '../core/format';
import { replayAnimation } from '../core/animation';
import { sideBySideLayoutQuery } from '../core/media-queries';
import { catalog, getCategory, getPoint, getZone, isCollectible, resolveCurrentId } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { setSheetPosition } from '../layout/bottom-sheet';
import { equivalentZoom, flyTo, leafletMap } from '../map/map-view';
import { refreshPointMarker, syncPointMarkers } from '../map/point-markers';
import { saveBrowserProgress } from '../progress/save-progress-notice';
import { syncUrlWithView } from '../state/url-state';
import { countStickers, isFaceDown, viewerState, visiblePointsIn, visiblePointsInZone } from '../state/viewer-state';
import { recordStickerChangeForAccount } from '../sync/progress-sync';
import { renderIcon } from '../ui/icons';
import { showToast } from '../ui/toast';
import { renderAlbumPage } from './album-page';
import { findNextMissingNear } from './missing-nearby';
import { renderSticker } from './sticker-html';

const pageElement = requireElement('#pagina');
const cardElement = requireElement('#ficha');

const backButton = (zoneName: string): string =>
  `<button class="ficha-volver" type="button" data-accion="volver">${renderIcon('arrow-left')} Página de ${escapeHtml(zoneName)}</button>`;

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
        <h2 class="ficha-nombre" id="ficha-nombre" tabindex="-1">Lámina con contenido de misiones</h2>
        <p class="ficha-tapada-texto">Su nombre o su nota hablan de misiones o de la historia. Si todavía no llegas ahí, mejor no mirar.</p>
        <dl class="ficha-datos"><div><dt>Categoría</dt><dd>${escapeHtml(category.name)}</dd></div><div><dt>Zona</dt><dd>${escapeHtml(zone.name)}</dd></div></dl>
      </div>
    </div>
    <div class="ficha-acciones ficha-acciones--en-linea"><button class="boton boton-secundario" type="button" data-accion="revelar">Ver esta lámina igual</button></div>`;
}

// With the sticker stuck, the "La encontré" spot shows the next missing one nearby: an extra tap opens another sticker
// instead of removing the one you just stuck.
function renderActionAfterSticking(point: MapPoint): string {
  const nextMissing = findNextMissingNear(point);
  if (!nextMissing)
    return '<button class="boton boton-secundario" type="button" data-accion="volver">Volver a la página</button>';
  return `<button class="boton boton-principal" type="button" data-accion="siguiente" data-punto-siguiente="${escapeHtml(nextMissing.id)}">
    Siguiente que te falta cerca</button>`;
}

/** Definition-list rows of the card: [term, already-escaped HTML]. */
function cardDetails(point: MapPoint, collectible: boolean, stuck: boolean): [string, string][] {
  const category = getCategory(point.categoryId);
  const inspiredBy = point.realWorldEquivalent ? (point.realWorldEquivalent.split(',')[0] ?? '') : '';
  const sourceLink = `<a href="${safeHttpsUrl(point.source.url)}" target="_blank" rel="noopener">${escapeHtml(point.source.name)}</a>`;
  const unstickButton = `Pegada <button class="ficha-despegar" type="button" data-accion="despegar">Despegar</button>`;
  const rows: ([string, string] | null)[] = [
    ['Categoría', escapeHtml(category.name)],
    point.type && point.type !== category.name ? ['Tipo', escapeHtml(point.type)] : null,
    point.area ? ['Sector', escapeHtml(point.area)] : null,
    inspiredBy ? ['Inspirado en', escapeHtml(inspiredBy)] : null,
    collectible && stuck ? ['En tu álbum', unstickButton] : null,
    point.unverified ? ['Sin verificar', 'nadie lo ha confirmado todavía'] : null,
    point.isMission ? ['Misiones', 'su nota menciona misiones o la historia'] : null,
    point.ultimateEditionOnly ? ['Edición', 'solo está en la Ultimate Edition del juego'] : null,
    ['Fuente', sourceLink],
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
    ? `<span class="visualmente-oculto">Número ${padTwoDigits(point.number)}: </span>`
    : '';
  const stickButton = `<button class="boton boton-principal" type="button" data-accion="pegar">${renderIcon('check')} La encontré</button>`;
  const actionsHtml = collectible
    ? `<div class="ficha-acciones">${stuck ? renderActionAfterSticking(point) : stickButton}</div>`
    : '<p class="ficha-lugar">Es un lugar del mapa, no una lámina: no cuenta para tu álbum.</p>';
  const noteHtml = point.text
    ? `<div class="ficha-nota"><p class="ficha-nota-titulo">Nota de ${escapeHtml(point.source.name)}, en inglés</p><p lang="en">${escapeHtml(point.text)}</p></div>`
    : '';
  cardElement.innerHTML = `
    <div class="ficha-cabeza">
      ${backButton(zone.name)}
      <button class="boton-icono" type="button" data-accion="compartir" aria-label="Compartir este punto" title="Compartir">${renderIcon('share-network')}</button>
    </div>
    <div class="ficha-cuerpo">
      ${renderSticker(point, { large: true })}
      <div>
        <h2 class="ficha-nombre" id="ficha-nombre" tabindex="-1">${hiddenNumber}${escapeHtml(point.name)}</h2>
        <dl class="ficha-datos">${detailsHtml}</dl>
      </div>
    </div>
    ${actionsHtml}
    ${noteHtml}`;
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
  viewerState.stuckIds.add(point.id);
  saveBrowserProgress();
  void recordStickerChangeForAccount(point.id, 1);
  renderAlbumPage({ bounceCounter: true });
  replayAnimation(findElement('.ficha .lamina--grande'), 'pegando');
  refreshPointMarker(point, { justStuck: true });
  findElement('.ficha-acciones .boton')?.focus({ preventScroll: true });
  const zone = getZone(point.zoneId);
  const zoneCounts = countStickers(visiblePointsInZone(point.zoneId));
  const categoryCounts = countStickers(visiblePointsIn(point.zoneId, point.categoryId));
  if (zoneCounts.stuck === zoneCounts.total) {
    showToast(`Página de ${zone.name} completa. Ni la policía te sigue el ritmo.`);
  } else if (categoryCounts.stuck === categoryCounts.total) {
    showToast(`${getCategory(point.categoryId).name} de ${zone.name}: completo. Siguiente.`);
  } else {
    showToast('Pegada. Una menos.', {
      action: { label: 'Deshacer', run: () => unstickPoint(point, { undoing: true }) },
    });
  }
}

export function unstickPoint(point: MapPoint, { undoing = false } = {}): void {
  viewerState.stuckIds.delete(point.id);
  saveBrowserProgress();
  void recordStickerChangeForAccount(point.id, 0);
  renderAlbumPage();
  refreshPointMarker(point);
  findElement('[data-accion="pegar"]')?.focus({ preventScroll: true });
  showToast(undoing ? 'Listo, la despegamos.' : 'Despegada. Pasa en las mejores familias.');
}

export async function sharePoint(point: MapPoint): Promise<void> {
  const url = `${location.href.split(/[?#]/)[0]}?punto=${encodeURIComponent(point.id)}`;
  const categoryName = getCategory(point.categoryId).name;
  const zoneName = getZone(point.zoneId).name;
  const shareText = isCollectible(point)
    ? `${categoryName} ${padTwoDigits(point.number)} de ${zoneName}: ${point.name}`
    : `${point.name}, ${zoneName}`;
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
    showToast('Enlace copiado. Pásaselo a quien quieras.');
  } catch {
    showToast('No pudimos copiar el enlace. Cópialo desde la barra de direcciones.');
  }
}
