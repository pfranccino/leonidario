// The category index of the album page: one collapsible section per category, with its sticker slots.
import { requireElement } from '../core/dom';
import { escapeHtml } from '../core/html';
import { formatNumber } from '../core/format';
import { catalog, getZone, LEONIDA_ZONE_ID } from '../data/points-catalog';
import type { Category, Zone } from '../data/points-model';
import { countStickers, SLOTS_PER_PAGE, viewerState, visiblePointsIn } from '../state/viewer-state';
import { renderCategoryGlyph, renderIcon } from '../ui/icons';
import { describePossibleRoute } from './route-stops';
import { renderSlot } from '../stickers/sticker-html';
import { text } from '../core/i18n';

const indexElement = requireElement('#indice');
const emptyStateElement = requireElement('#vacio');

function renderCategorySlots(category: Category, zone: Zone): string {
  const points = visiblePointsIn(zone.id, category.id);
  if (points.length === 0) {
    return `<p class="seccion-nota">${escapeHtml(text.index.noneInZone(category.name, zone.name))}</p>
      <button class="boton boton-secundario" type="button" data-cerrar-seccion>${text.index.viewAllCategories}</button>`;
  }
  const shownPoints = points.slice(0, viewerState.visibleSlotCount);
  const remainingCount = points.length - shownPoints.length;
  const slots = shownPoints
    .map((point) => `<li>${renderSlot(point, { current: viewerState.selectedPointId === point.id })}</li>`)
    .join('');
  const showMoreButton =
    remainingCount > 0
      ? `<button class="boton boton-secundario mas" type="button" data-mas>${text.index.showMore(Math.min(remainingCount, SLOTS_PER_PAGE), remainingCount)}</button>`
      : '';
  return `<p class="seccion-nota">${text.index.mapShowsCategory}</p>
    <div class="seccion-acciones">${renderRouteButton()}${renderShareProgressButton(category)}</div>
    <ol class="casilleros">${slots}</ol>
    ${showMoreButton}`;
}

function renderRouteButton(): string {
  const possibleRoute = describePossibleRoute();
  if (!possibleRoute) return '';
  const { stopCount, coversAll } = possibleRoute;
  const label = coversAll ? text.route.startWithAll(stopCount) : text.route.startWithNearest(stopCount);
  return `<button class="boton boton-secundario" type="button" data-recorrido>${label}</button>`;
}

/** Only with something to show: a sticker of this category stuck anywhere, since the image counts all of Leonida. */
function renderShareProgressButton(category: Category): string {
  if (countStickers(visiblePointsIn(LEONIDA_ZONE_ID, category.id)).stuck === 0) return '';
  return `<button class="boton boton-secundario" type="button" data-compartir-avance>${renderIcon('share-network')} ${text.shareProgress.button}</button>`;
}

function renderCategorySection(category: Category, zone: Zone, groupCollectible: boolean): string {
  const { total, stuck, all } = countStickers(visiblePointsIn(zone.id, category.id));
  const isOpen = viewerState.openCategoryId === category.id;
  const isComplete = groupCollectible && total > 0 && stuck === total;
  const countBadge = groupCollectible ? `${formatNumber(stuck)}/${formatNumber(total)}` : formatNumber(all);
  const spokenCount = groupCollectible ? text.index.stuckOfTotal(stuck, total) : text.index.placesCount(all);
  const progress = groupCollectible && total ? stuck / total : 0;
  return `<li class="seccion${isOpen ? ' es-abierta' : ''}${isComplete ? ' es-completa' : ''}">
        <button class="seccion-cabeza" type="button" data-seccion="${category.id}" aria-expanded="${isOpen}" aria-controls="seccion-${category.id}"
          aria-describedby="desc-cat-${category.id}" style="--avance:${progress}">
          ${renderCategoryGlyph(category.id)}<span class="seccion-nombre">${escapeHtml(category.name)}</span> <span class="seccion-cuenta">${countBadge}</span>${renderIcon('caret-up')}
        </button>
        <span id="desc-cat-${category.id}" hidden>${spokenCount}.</span>
        <div class="seccion-cuerpo" id="seccion-${category.id}"${isOpen ? '' : ' hidden'}>${isOpen ? renderCategorySlots(category, zone) : ''}</div>
      </li>`;
}

function renderEmptyState(visibleGroupCount: number, indexHtml: string, zone: Zone): void {
  if (visibleGroupCount === 0) {
    emptyStateElement.hidden = false;
    emptyStateElement.innerHTML = `<p>${text.index.allGroupsHidden}</p>
      <button class="boton boton-secundario" type="button" data-mostrar-todo>${text.index.showAllGroups}</button>`;
  } else if (!indexHtml) {
    emptyStateElement.hidden = false;
    emptyStateElement.innerHTML = `<p>${escapeHtml(text.index.blankPage(zone.name))}</p>`;
  } else {
    emptyStateElement.hidden = true;
    emptyStateElement.innerHTML = '';
  }
}

export function renderCategoryIndex(): void {
  const zone = getZone(viewerState.zoneId);
  const visibleGroups = catalog.groups.filter((group) => !viewerState.hiddenGroupIds.has(group.id));
  const indexHtml = visibleGroups
    .map((group) => {
      const categories = catalog.categories.filter(
        (category) =>
          category.groupId === group.id &&
          (visiblePointsIn(zone.id, category.id).length > 0 || category.id === viewerState.openCategoryId),
      );
      if (categories.length === 0) return '';
      const sections = categories.map((category) => renderCategorySection(category, zone, group.collectible)).join('');
      const notCountedNote = group.collectible ? '' : ` <span>${text.index.notCounted}</span>`;
      return `<h3 class="indice-grupo">${escapeHtml(group.name)}${notCountedNote}</h3><ul class="secciones">${sections}</ul>`;
    })
    .join('');
  indexElement.innerHTML = indexHtml;
  renderEmptyState(visibleGroups.length, indexHtml, zone);
}
