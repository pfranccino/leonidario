// Pins and clusters on the map. Nearby stickers stack up; zooming in spreads the cluster.
// The selected point stays outside the cluster.
import { escapeHtml } from '../core/html';
import { formatNumber, padTwoDigits } from '../core/format';
import { replayAnimation } from '../core/animation';
import { reducedMotionQuery } from '../core/media-queries';
import { activeExperiments } from '../core/performance-experiments';
import { catalog, getCategory, getPoint, isCollectible } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { selectPoint } from '../album/point-card';
import { renderMiniSticker } from '../album/sticker-html';
import { pinLabel } from '../album/sticker-labels';
import { getCoveredMapHeight } from '../layout/bottom-sheet';
import { isFaceDown, isShownByMissionFilter, viewerState } from '../state/viewer-state';
import { L, type Leaflet } from './leaflet-global';
import { equivalentZoom, leafletMap } from './map-view';

type PointMarker = Leaflet.Marker & { options: Leaflet.MarkerOptions & { pointId: string } };

const MIN_TOUCH_TARGET_PX = 44;

function clusterBadgeSize(markerCount: number): number {
  if (markerCount < 10) return 32;
  if (markerCount < 100) return 38;
  if (markerCount < 1000) return 44;
  return 50;
}

function createClusterIcon(cluster: Leaflet.MarkerCluster): Leaflet.DivIcon {
  const childMarkers = cluster.getAllChildMarkers() as PointMarker[];
  const markerCount = childMarkers.length;
  const pointsPerZone: Record<string, number> = {};
  let collectibleCount = 0;
  let stuckCount = 0;
  for (const marker of childMarkers) {
    const point = getPoint(marker.options.pointId);
    pointsPerZone[point.zoneId] = (pointsPerZone[point.zoneId] ?? 0) + 1;
    if (isCollectible(point)) {
      collectibleCount += 1;
      if (viewerState.stuckIds.has(point.id)) stuckCount += 1;
    }
  }
  const dominantZoneId = Object.keys(pointsPerZone).reduce((best, candidate) =>
    (pointsPerZone[candidate] ?? 0) > (pointsPerZone[best] ?? 0) ? candidate : best,
  );
  const complete = collectibleCount > 0 && stuckCount === collectibleCount;
  const badgeSize = clusterBadgeSize(markerCount);
  const touchTargetSize = Math.max(MIN_TOUCH_TARGET_PX, badgeSize + 10);
  const progress = collectibleCount ? stuckCount / collectibleCount : 0;
  const stuckNote = collectibleCount ? `, ${stuckCount} de ${collectibleCount} láminas pegadas` : '';
  return L.divIcon({
    className: 'pila-pin',
    iconSize: [touchTargetSize, touchTargetSize],
    // A pile of stickers, not a sticker: the number is plain text (how many points there are) and the bottom strip
    // shows how much of that pile is already stuck, in the zone colour.
    html: `<span class="pila${complete ? ' es-completa' : ''}" data-zona="${dominantZoneId}" style="--tam:${badgeSize}px;--avance:${progress}">${formatNumber(markerCount)}<span class="pila-avance" aria-hidden="true"></span><span class="visualmente-oculto"> puntos juntos${stuckNote}. Acercar</span></span>`,
  });
}

function clusterRadiusForZoom(zoom: number): number {
  const experimentScale = activeExperiments.has('radio') ? 1.5 : activeExperiments.has('radio125') ? 1.25 : 1;
  if (zoom >= equivalentZoom(4)) return experimentScale * 48;
  if (zoom >= equivalentZoom(3)) return experimentScale * 52;
  if (zoom >= equivalentZoom(2)) return experimentScale * 72;
  return experimentScale * 96;
}

const clusterGroup = L.markerClusterGroup({
  chunkedLoading: true,
  showCoverageOnHover: false,
  zoomToBoundsOnClick: false,
  spiderfyOnMaxZoom: false,
  animate: !reducedMotionQuery.matches && !activeExperiments.has('sinanim'),
  // Far away, more grouping so the map does not fill with clusters; close up, less, to see each sticker.
  // No radius goes under 48 px: two clusters do not overlap and each keeps its 44 px touch area.
  maxClusterRadius: clusterRadiusForZoom,
  spiderLegPolylineOptions: { weight: 1.5, color: '#14181C', opacity: 0.6 },
  iconCreateFunction: createClusterIcon,
});

installClusterExperiments();

function installClusterExperiments(): void {
  const offscreenMargin = activeExperiments.has('margen50') ? 0.5 : activeExperiments.has('margen') ? 0.25 : null;
  if (offscreenMargin !== null) {
    // EXPERIMENT: on desktop, less margin outside the screen (markercluster uses a whole screen).
    type ClusterGroupInternals = {
      _getExpandedVisibleBounds(): Leaflet.LatLngBounds;
      _checkBoundsMaxLat(bounds: Leaflet.LatLngBounds): Leaflet.LatLngBounds;
      _mapBoundsInfinite: Leaflet.LatLngBounds;
      _map: Leaflet.Map;
      options: Leaflet.MarkerClusterGroupOptions;
    };
    const internals = clusterGroup as unknown as ClusterGroupInternals;
    internals._getExpandedVisibleBounds = function (this: ClusterGroupInternals) {
      if (!this.options.removeOutsideVisibleBounds) return this._mapBoundsInfinite;
      const padding = L.Browser.mobile && !activeExperiments.has('margenmovil') ? 0 : offscreenMargin;
      return this._checkBoundsMaxLat(this._map.getBounds().pad(padding));
    };
  }
  if (activeExperiments.has('vivo')) {
    // EXPERIMENT: complete the clusters while dragging (drag and inertia only, never during zoom).
    const internals = clusterGroup as unknown as { _moveEnd(): void; _inZoomAnimation: number };
    const throttleMs = activeExperiments.has('vivo100') ? 100 : activeExperiments.has('vivo60') ? 60 : 150;
    let lastUpdateMs = 0;
    let dragging = false;
    let zooming = false;
    clusterGroup.on('add', () => {
      leafletMap.on({
        dragstart: () => (dragging = true),
        moveend: () => (dragging = false),
        zoomstart: () => (zooming = true),
        zoomend: () => (zooming = false),
        move: () => {
          if (!dragging || zooming || internals._inZoomAnimation) return;
          const nowMs = performance.now();
          if (nowMs - lastUpdateMs < throttleMs) return;
          lastUpdateMs = nowMs;
          internals._moveEnd();
        },
      });
    });
  }
  if (activeExperiments.has('ver')) Object.assign(window, { __pilas: clusterGroup, __punto: getPoint });
}

const markersByPointId = new Map<string, PointMarker>();

function createPinIcon(point: MapPoint): Leaflet.DivIcon {
  return L.divIcon({
    className: `pin${viewerState.selectedPointId === point.id ? ' es-elegido' : ''}`,
    iconSize: [MIN_TOUCH_TARGET_PX, MIN_TOUCH_TARGET_PX],
    iconAnchor: [MIN_TOUCH_TARGET_PX / 2, MIN_TOUCH_TARGET_PX / 2],
    html: renderMiniSticker(point),
  });
}

function getOrCreateMarker(point: MapPoint): PointMarker {
  const existingMarker = markersByPointId.get(point.id);
  if (existingMarker) return existingMarker;
  const options = { icon: createPinIcon(point), keyboard: true, riseOnHover: true, pointId: point.id };
  const marker = L.marker(point.latLng, options) as PointMarker;
  marker.on('add', () => marker.getElement()?.setAttribute('aria-label', pinLabel(point)));
  marker.on('click', () => selectPoint(point.id));
  markersByPointId.set(point.id, marker);
  return marker;
}

const clusteredPointIds = new Set<string>();
/** The selected point's marker, placed outside the cluster. */
let standalonePointId: string | null = null;

export function refreshPointMarker(point: MapPoint, { justStuck = false } = {}): void {
  const marker = markersByPointId.get(point.id);
  if (!marker) return;
  const isSelected = viewerState.selectedPointId === point.id;
  marker.setIcon(createPinIcon(point));
  marker.getElement()?.setAttribute('aria-label', pinLabel(point));
  marker.setZIndexOffset(isSelected ? 1000 : 0);
  marker.unbindTooltip();
  if (isSelected && leafletMap.hasLayer(marker)) {
    const numberPrefix = isCollectible(point) ? `${padTwoDigits(point.number)} · ` : '';
    marker
      .bindTooltip(`${numberPrefix}${escapeHtml(point.name)}`, {
        permanent: true,
        direction: 'top',
        offset: [0, -20],
        className: 'pin-etiqueta',
      })
      .openTooltip();
  }
  if (clusteredPointIds.has(point.id)) clusterGroup.refreshClusters(marker);
  if (justStuck) replayAnimation(marker.getElement()?.querySelector('.lamina'), 'pegando');
}

const belongsInCluster = (point: MapPoint): boolean =>
  isShownByMissionFilter(point) &&
  !viewerState.hiddenGroupIds.has(getCategory(point.categoryId).groupId) &&
  (!viewerState.openCategoryId || point.categoryId === viewerState.openCategoryId) &&
  point.id !== viewerState.selectedPointId;

/** Brings the markers on the map in line with the filters and the selected point. */
export function syncPointMarkers(): void {
  if (standalonePointId && standalonePointId !== viewerState.selectedPointId) {
    const marker = markersByPointId.get(standalonePointId);
    marker?.unbindTooltip();
    marker?.remove();
    standalonePointId = null;
  }
  const markersToAdd: PointMarker[] = [];
  const markersToRemove: PointMarker[] = [];
  for (const point of catalog.points) {
    const shouldBeClustered = belongsInCluster(point);
    if (shouldBeClustered && !clusteredPointIds.has(point.id)) {
      markersToAdd.push(getOrCreateMarker(point));
      clusteredPointIds.add(point.id);
    }
    if (!shouldBeClustered && clusteredPointIds.has(point.id)) {
      const marker = markersByPointId.get(point.id);
      if (marker) markersToRemove.push(marker);
      clusteredPointIds.delete(point.id);
    }
  }
  if (markersToRemove.length) clusterGroup.removeLayers(markersToRemove);
  if (markersToAdd.length) clusterGroup.addLayers(markersToAdd);
  const selectedId = viewerState.selectedPointId;
  if (selectedId && standalonePointId !== selectedId && !isFaceDown(getPoint(selectedId))) {
    getOrCreateMarker(getPoint(selectedId)).addTo(leafletMap);
    standalonePointId = selectedId;
  }
}

export function installPointMarkers(): void {
  leafletMap.addLayer(clusterGroup);
  clusterGroup.on('clusterclick', (event) => {
    const cluster = (event as Leaflet.LeafletEvent & { layer: Leaflet.MarkerCluster }).layer;
    const coveredHeight = getCoveredMapHeight();
    const zoomToFit = leafletMap.getBoundsZoom(cluster.getBounds(), false, L.point(80, 80 + coveredHeight));
    const maxZoom = leafletMap.getMaxZoom();
    if (leafletMap.getZoom() >= maxZoom || zoomToFit <= leafletMap.getZoom()) {
      cluster.spiderfy();
    } else {
      leafletMap.fitBounds(cluster.getBounds(), {
        paddingTopLeft: [40, 40],
        paddingBottomRight: [40, 40 + coveredHeight],
        maxZoom,
        animate: !reducedMotionQuery.matches,
      });
    }
  });
}
