// Local search over name, category, zone, area and type, ignoring accents and case (D-15).
import { requireElement } from '../core/dom';
import { escapeHtml } from '../core/html';
import { formatNumber, normalizeForSearch, padTwoDigits } from '../core/format';
import { catalog, getCategory, getZone, isCollectible } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { selectPoint } from '../album/point-card';
import { renderUnverifiedMark } from '../album/sticker-html';
import { isShownByMissionFilter, viewerState } from '../state/viewer-state';
import { renderCategoryGlyph } from './icons';

const searchDialog = requireElement<HTMLDialogElement>('#buscador');
const searchInput = requireElement<HTMLInputElement>('#buscar');
const summaryElement = requireElement('#buscador-resumen');
const resultsElement = requireElement('#resultados');
const MAX_RESULTS = 40;

function ensureSearchText(): void {
  for (const point of catalog.points) {
    point.searchText ??= normalizeForSearch(
      `${point.name} ${getCategory(point.categoryId).name} ${getZone(point.zoneId).name} ${point.area} ${point.type ?? ''}`,
    );
  }
}

/** Names that start with the query first, then stickers, then places. */
const resultRank = (point: MapPoint, query: string): number =>
  (normalizeForSearch(point.name).startsWith(query) ? 0 : 2) + (isCollectible(point) ? 0 : 1);

function summaryText(matchCount: number): string {
  // With missions hidden, it does not say whether there are matches among them: that also tells something.
  const hiddenMissionsNote = viewerState.missionsVisible ? '' : ' Las misiones están ocultas.';
  if (matchCount === 0) {
    return viewerState.missionsVisible
      ? 'Nada con ese nombre. Prueba con otra palabra.'
      : 'Nada con ese nombre. Si buscas algo de una misión, actívalas con el interruptor "Misiones" de la página.';
  }
  if (matchCount > MAX_RESULTS) {
    return `${formatNumber(matchCount)} resultados. Te muestro los primeros ${MAX_RESULTS}: escribe más para afinar.${hiddenMissionsNote}`;
  }
  return `${formatNumber(matchCount)} ${matchCount === 1 ? 'resultado' : 'resultados'}.${hiddenMissionsNote}`;
}

function renderResult(point: MapPoint): string {
  const zone = getZone(point.zoneId);
  const collectible = isCollectible(point);
  const stuck = collectible && viewerState.stuckIds.has(point.id);
  const stickerClasses = `lamina lamina--mini${stuck ? ' es-pegada' : ''}${point.unverified ? ' es-dudosa' : ''}`;
  const numberText = collectible ? ` ${padTwoDigits(point.number)}` : '';
  return `<li><button class="resultado" type="button" data-punto="${escapeHtml(point.id)}">
      <span class="${stickerClasses}" data-zona="${point.zoneId}" aria-hidden="true">${renderCategoryGlyph(point.categoryId)}${renderUnverifiedMark(point)}</span>
      <span><span class="resultado-nombre">${escapeHtml(point.name)}</span>
      <span class="resultado-meta">${escapeHtml(getCategory(point.categoryId).name)}${numberText} · ${escapeHtml(zone.name)}${stuck ? ' · pegada' : ''}</span></span>
    </button></li>`;
}

export function runSearch(): void {
  const query = normalizeForSearch(searchInput.value.trim());
  if (!query) {
    summaryElement.textContent = catalog.points.length
      ? `Escribe para buscar entre ${formatNumber(catalog.points.length)} puntos de toda Leonida.`
      : 'Los puntos todavía no cargan.';
    resultsElement.innerHTML = '';
    return;
  }
  ensureSearchText();
  const words = query.split(/\s+/);
  const matches = catalog.points
    .filter((point) => words.every((word) => point.searchText?.includes(word)))
    .filter(isShownByMissionFilter);
  matches.sort((left, right) => resultRank(left, query) - resultRank(right, query));
  summaryElement.textContent = summaryText(matches.length);
  resultsElement.innerHTML = matches.slice(0, MAX_RESULTS).map(renderResult).join('');
}

export function openSearch(): void {
  runSearch();
  searchInput.focus();
}

export function installSearchDialog(): void {
  searchInput.addEventListener('input', runSearch);
  resultsElement.addEventListener('click', (event) => {
    const resultButton = (event.target as Element).closest<HTMLElement>('[data-punto]');
    if (!resultButton) return;
    searchDialog.close();
    selectPoint(resultButton.dataset['punto'] ?? '');
  });
}
