// Top of the album page: the progress band, the zone tabs and the group filters (with the "Misiones" switch).
import { requireElement } from '../core/dom';
import { escapeHtml } from '../core/html';
import { formatNumber } from '../core/format';
import { replayAnimation } from '../core/animation';
import { catalog, getZone, LEONIDA_ZONE, LEONIDA_ZONE_ID } from '../data/points-catalog';
import { allPointsIn, countStickers, viewerState, visiblePointsInZone } from '../state/viewer-state';
import { renderGroupGlyph, renderIcon } from '../ui/icons';
import { progressPhrase } from '../stickers/sticker-labels';
import { pagePath, text } from '../core/i18n';

const albumElement = requireElement('#album');

export function renderProgressBand({ bounceCounter = false } = {}): void {
  const zone = getZone(viewerState.zoneId);
  const { total, stuck } = countStickers(visiblePointsInZone(zone.id));
  albumElement.dataset['zona'] = zone.id;
  requireElement('#zona-nombre').textContent = zone.name;
  requireElement('#contador-num').textContent = formatNumber(stuck);
  requireElement('#contador-total').textContent = ` ${text.layout.counterTotal(total)}`;
  requireElement('#avance-relleno').style.setProperty('--avance', total ? String(stuck / total) : '0');
  requireElement('#banda-frase').textContent = progressPhrase(stuck, total);
  requireElement('#banda-compartir').hidden = stuck === 0;
  if (bounceCounter) replayAnimation(requireElement('#contador-num'), 'salta');
}

export function renderZoneTabs(): void {
  requireElement('#zonas-lista').innerHTML = [LEONIDA_ZONE, ...catalog.zones]
    .map((zone) => {
      const { total, stuck } = countStickers(visiblePointsInZone(zone.id));
      const counts = `${formatNumber(stuck)}/${formatNumber(total)}`;
      // A link to the region's page: it can be opened in another tab or copied. A normal click changes zone here.
      // The link carries the open category, like the zone change here (R11-3).
      const path = pagePath(zone.id === LEONIDA_ZONE_ID ? '/' : `/${zone.id}`);
      const categoryQuery = viewerState.openCategoryId ? `?cat=${encodeURIComponent(viewerState.openCategoryId)}` : '';
      const current = zone.id === viewerState.zoneId ? ' aria-current="page"' : '';
      // The accessible name is what shows ("Keys 0/652"); the detail goes in the description.
      return `<li><a class="zona-tab" href="${path}${categoryQuery}" data-zona="${zone.id}"${current}
      aria-describedby="desc-zona-${zone.id}"><span>${escapeHtml(zone.shortName)}</span> <span class="zona-tab-cuenta">${counts}</span></a>
      <span id="desc-zona-${zone.id}" hidden>${escapeHtml(text.controls.zoneTabDescription(zone.name, stuck, total))}</span></li>`;
    })
    .join('');
}

function renderMissionsSwitch(): string {
  // While hidden, the count is not shown: the number also tells something about the story.
  const missionCountInZone = catalog.categories
    .flatMap((category) => allPointsIn(viewerState.zoneId, category.id))
    .filter((point) => point.isMission).length;
  const countBadge = viewerState.missionsVisible
    ? `<span class="filtro-cuenta">${formatNumber(missionCountInZone)}</span>`
    : '';
  const stateDescription = viewerState.missionsVisible
    ? text.controls.missionsVisible(missionCountInZone)
    : text.controls.missionsHidden;
  return `<li><button class="filtro filtro--misiones" type="button" data-misiones aria-pressed="${viewerState.missionsVisible}" aria-describedby="desc-misiones">
    <span class="filtro-nombre">${text.controls.missions}</span> ${countBadge}</button>
    <span id="desc-misiones" hidden>${text.controls.missionsDescription(stateDescription)}</span></li>`;
}

// First in the row: it is the question of whoever plays, "what am I missing here".
const renderOnlyMissingSwitch = (): string =>
  `<li><button class="filtro filtro--casilla" type="button" data-solo-faltan aria-pressed="${viewerState.onlyMissing}" aria-describedby="desc-solo-faltan">
    <span class="filtro-casilla" aria-hidden="true">${renderIcon('check')}</span><span class="filtro-nombre">${text.controls.onlyMissing}</span></button>
    <span id="desc-solo-faltan" hidden>${text.controls.onlyMissingDescription}</span></li>`;

export function renderGroupFilters(): void {
  const pointsInZone = visiblePointsInZone(viewerState.zoneId);
  const groupButtons = catalog.groups
    .map((group) => {
      const pointsInGroup = pointsInZone.filter((point) => point.groupId === group.id);
      const { total, stuck, all } = countStickers(pointsInGroup);
      const visible = !viewerState.hiddenGroupIds.has(group.id);
      const countBadge = group.collectible ? `${formatNumber(stuck)}/${formatNumber(total)}` : formatNumber(all);
      const spokenCount = group.collectible
        ? text.controls.groupStuckInZone(stuck, total)
        : text.controls.groupPlacesInZone(all);
      const visibility = visible ? text.controls.groupVisible : text.controls.groupHidden;
      return `<li><button class="filtro" type="button" data-grupo="${group.id}" aria-pressed="${visible}" aria-describedby="desc-grupo-${group.id}">
      <span class="filtro-icono">${renderGroupGlyph(group.id)}</span><span class="filtro-nombre">${escapeHtml(group.name)}</span> <span class="filtro-cuenta">${countBadge}</span></button>
      <span id="desc-grupo-${group.id}" hidden>${spokenCount}. ${visibility}</span></li>`;
    })
    .join('');
  requireElement('#filtros-lista').innerHTML = renderOnlyMissingSwitch() + groupButtons + renderMissionsSwitch();
}
