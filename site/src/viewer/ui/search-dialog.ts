// Local search over name, category, zone, area and type, ignoring accents and case (D-15). A guide that matches comes
// first: whoever writes "portal" wants its steps in order (D-29). Then, a category that matches, which opens whole:
// whoever writes "flamenco" wants them all, not one by one. Then, the names over the map
// and the areas of the addresses (neighbourhoods, towns, islands, counties): choosing one takes the map
// there.
import { requireElement } from '../core/dom';
import { escapeHtml } from '../core/html';
import { afterNextPaint } from '../core/scheduling';
import { normalizeForSearch, padTwoDigits } from '../core/format';
import { catalog, getCategory, getZone, isCollectible, LEONIDA_ZONE_ID } from '../data/points-catalog';
import type { Category, MapPlace, MapPoint } from '../data/points-model';
import { findGuides, GUIDES, type Guide } from '../../shared/guides';
import { startGuide } from '../album/category-route';
import { openCategoryInLeonida } from '../album/open-category';
import { closePointCard, selectPoint } from '../album/point-actions';
import { flyToPlace } from '../map/map-view';
import { renderUnverifiedMark } from '../stickers/sticker-html';
import { isShownByMissionFilter, viewerState, visiblePointsIn } from '../state/viewer-state';
import { renderCategoryGlyph, renderIcon } from './icons';
import { locale, text } from '../core/i18n';

const searchDialog = requireElement<HTMLDialogElement>('#buscador');
const searchInput = requireElement<HTMLInputElement>('#buscar');
const summaryElement = requireElement('#buscador-resumen');
const resultsElement = requireElement('#resultados');
const MAX_RESULTS = 40;
const MAX_PLACE_RESULTS = 5;
const MAX_CATEGORY_RESULTS = 3;

function ensureSearchText(): void {
  for (const point of catalog.points) {
    point.searchText ??= normalizeForSearch(
      `${point.name} ${getCategory(point.categoryId).name} ${getZone(point.zoneId).name} ${point.area} ${point.type ?? ''}`,
    );
  }
}

interface CategoryMatch {
  category: Category;
  pointCount: number;
}

/** Categories by name. One with only hidden missions is left out: naming it would tell something about the story. */
function findCategories(words: readonly string[]): CategoryMatch[] {
  return catalog.categories
    .filter((category) => {
      const name = normalizeForSearch(category.name);
      return words.every((word) => name.includes(word));
    })
    .map((category) => ({ category, pointCount: visiblePointsIn(LEONIDA_ZONE_ID, category.id).length }))
    .filter(({ pointCount }) => pointCount > 0)
    .slice(0, MAX_CATEGORY_RESULTS);
}

/** Places match on their name only: "vice city" should list Vice City, not every neighbourhood inside it. */
function findPlaces(words: readonly string[], query: string): MapPlace[] {
  for (const place of catalog.places) place.searchText ??= normalizeForSearch(place.name);
  return catalog.places
    .filter((place) => words.every((word) => place.searchText?.includes(word)))
    .sort((left, right) => Number(!left.searchText?.startsWith(query)) - Number(!right.searchText?.startsWith(query)))
    .slice(0, MAX_PLACE_RESULTS);
}

/** Names that start with the query first, then stickers, then places. */
const resultRank = (point: MapPoint, query: string): number =>
  (normalizeForSearch(point.name).startsWith(query) ? 0 : 2) + (isCollectible(point) ? 0 : 1);

function summaryText(matchCount: number): string {
  // With missions hidden, it does not say whether there are matches among them: that also tells something.
  const hiddenMissionsNote = viewerState.missionsVisible ? '' : text.search.missionsHiddenNote;
  if (matchCount === 0) {
    return viewerState.missionsVisible ? text.search.noResults : text.search.noResultsMissionsHidden;
  }
  if (matchCount > MAX_RESULTS) {
    return `${text.search.tooMany(matchCount, MAX_RESULTS)}${hiddenMissionsNote}`;
  }
  return `${text.search.results(matchCount)}${hiddenMissionsNote}`;
}

function renderGuideResult(guide: Guide): string {
  return `<li><button class="resultado" type="button" data-guia="${guide.id}">
      <span class="resultado-lugar" aria-hidden="true">${renderIcon('path')}</span>
      <span><span class="resultado-nombre">${escapeHtml(guide.names[locale])}</span>
      <span class="resultado-meta">${text.search.guide(guide.stopIds.length)}</span></span>
    </button></li>`;
}

function renderCategoryResult({ category, pointCount }: CategoryMatch): string {
  return `<li><button class="resultado" type="button" data-categoria="${category.id}">
      <span class="resultado-lugar" aria-hidden="true">${renderCategoryGlyph(category.id)}</span>
      <span><span class="resultado-nombre">${escapeHtml(category.name)}</span>
      <span class="resultado-meta">${text.search.wholeCategory(pointCount)}</span></span>
    </button></li>`;
}

function renderPlaceResult(place: MapPlace): string {
  return `<li><button class="resultado" type="button" data-lugar="${catalog.places.indexOf(place)}">
      <span class="resultado-lugar" aria-hidden="true">${renderIcon('map-pin')}</span>
      <span><span class="resultado-nombre">${escapeHtml(place.name)}</span>
      <span class="resultado-meta">${escapeHtml(text.search.placeKinds[place.kind])} · ${escapeHtml(getZone(place.zoneId).name)} · ${text.search.goOnMap}</span></span>
    </button></li>`;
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
      <span class="resultado-meta">${escapeHtml(getCategory(point.categoryId).name)}${numberText} · ${escapeHtml(zone.name)}${stuck ? ` · ${text.search.stuck}` : ''}</span></span>
    </button></li>`;
}

export function runSearch(): void {
  const query = normalizeForSearch(searchInput.value.trim());
  if (!query) {
    summaryElement.textContent = catalog.points.length
      ? text.search.prompt(catalog.points.length)
      : text.search.notLoaded;
    resultsElement.innerHTML = '';
    return;
  }
  ensureSearchText();
  const words = query.split(/\s+/);
  const matches = catalog.points
    .filter((point) => words.every((word) => point.searchText?.includes(word)))
    .filter(isShownByMissionFilter);
  matches.sort((left, right) => resultRank(left, query) - resultRank(right, query));
  const places = findPlaces(words, query);
  const categories = findCategories(words);
  const guides = catalog.points.length ? findGuides(words) : [];
  summaryElement.textContent = summaryText(guides.length + categories.length + places.length + matches.length);
  resultsElement.innerHTML =
    guides.map(renderGuideResult).join('') +
    categories.map(renderCategoryResult).join('') +
    places.map(renderPlaceResult).join('') +
    matches
      .slice(0, MAX_RESULTS - guides.length - categories.length - places.length)
      .map(renderResult)
      .join('');
}

export function openSearch(): void {
  runSearch();
  searchInput.focus();
  // Ready before the first letter: normalizing thousands of names on that key made it lag.
  afterNextPaint(ensureSearchText);
}

export function installSearchDialog(): void {
  searchInput.addEventListener('input', runSearch);
  resultsElement.addEventListener('click', (event) => {
    const guideButton = (event.target as Element).closest<HTMLElement>('[data-guia]');
    const guide = guideButton && GUIDES.find(({ id }) => id === guideButton.dataset['guia']);
    if (guide) {
      searchDialog.close();
      startGuide(guide);
      return;
    }
    const categoryButton = (event.target as Element).closest<HTMLElement>('[data-categoria]');
    if (categoryButton) {
      searchDialog.close();
      openCategoryInLeonida(categoryButton.dataset['categoria'] ?? '');
      return;
    }
    const placeButton = (event.target as Element).closest<HTMLElement>('[data-lugar]');
    const place = placeButton ? catalog.places[Number(placeButton.dataset['lugar'])] : undefined;
    if (place) {
      searchDialog.close();
      if (viewerState.selectedPointId) closePointCard();
      flyToPlace(place);
      return;
    }
    const resultButton = (event.target as Element).closest<HTMLElement>('[data-punto]');
    if (!resultButton) return;
    searchDialog.close();
    selectPoint(resultButton.dataset['punto'] ?? '');
  });
}
