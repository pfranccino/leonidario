// Pins and clusters on the map. Nearby stickers stack up; zooming in spreads the cluster.
// The selected point and the stops of a route stay outside the clusters.
import { escapeHtml } from '../core/html';
import { formatNumber, padTwoDigits } from '../core/format';
import { replayAnimation } from '../core/animation';
import { reducedMotionQuery } from '../core/media-queries';
import { yieldToBrowser } from '../core/scheduling';
import { catalog, getPoint, isCollectible } from '../data/points-catalog';
import type { MapPoint } from '../data/points-model';
import { renderMiniSticker } from '../stickers/sticker-html';
import { pinLabel } from '../stickers/sticker-labels';
import { getCoveredMapHeight } from '../layout/bottom-sheet';
import { isFaceDown, isShownByMissionFilter, routeStopNumber, viewerState } from '../state/viewer-state';
import { L, type Leaflet } from './leaflet-global';
import { equivalentZoom, leafletMap } from './map-view';
import { text } from '../core/i18n';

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
  return L.divIcon({
    className: 'pila-pin',
    iconSize: [touchTargetSize, touchTargetSize],
    // A pile of stickers, not a sticker: the number is plain text (how many points there are) and the bottom strip
    // shows how much of that pile is already stuck, in the zone colour.
    html: `<span class="pila${complete ? ' es-completa' : ''}" data-zona="${dominantZoneId}" style="--tam:${badgeSize}px;--avance:${progress}">${formatNumber(markerCount)}<span class="pila-avance" aria-hidden="true"></span><span class="visualmente-oculto">${text.map.clusterLabel(stuckCount, collectibleCount)}</span></span>`,
  });
}

// Far away, more grouping so the map does not fill with clusters; close up, less, to see each sticker.
// No radius goes under 72 px: two clusters do not overlap and each keeps its 44 px touch area. They are 1.5 times the
// previous radii (48, 52, 72, 96): with fewer clusters and pins in the DOM, the phone stops stuttering at the end of a
// pinch (decided by Paul on 12 Dec 2026, Codex review 10; zone mixing measured in
// docs/revisiones/datos-10-fluidez/mezcla-radio.txt).
function clusterRadiusForZoom(zoom: number): number {
  if (zoom >= equivalentZoom(4)) return 72;
  if (zoom >= equivalentZoom(3)) return 78;
  if (zoom >= equivalentZoom(2)) return 108;
  return 144;
}

// Largest cluster that a tap fans out before reaching the maximum zoom; bigger ones are zoomed into.
const MAX_SPIDERFY_MARKERS = 30;

// markercluster adds pins in chunks (chunkedLoading) and continues in a setTimeout. If a filter changes meanwhile,
// removeLayers does not find the pins of the pending chunk and that chunk would add them anyway. So syncs never
// overlap: one that arrives during a chunked add runs again when it finishes (Codex review 10, N3).
const CHUNK_DURATION_MS = 40;
const CHUNK_PAUSE_MS = 8;
let chunkedAddInProgress = false;
let syncRequestedDuringChunks = false;

const clusterGroup = L.markerClusterGroup({
  chunkedLoading: true,
  // Short chunks: with the default 200 ms, adding the points froze the phone for that long several times in a row.
  chunkInterval: CHUNK_DURATION_MS,
  chunkDelay: CHUNK_PAUSE_MS,
  // When the last chunk finishes, a sync requested meanwhile runs with the state of that moment.
  chunkProgress: (processedCount: number, totalCount: number) => {
    if (processedCount < totalCount) return;
    chunkedAddInProgress = false;
    if (syncRequestedDuringChunks) {
      syncRequestedDuringChunks = false;
      syncPointMarkers();
    }
  },
  showCoverageOnHover: false,
  zoomToBoundsOnClick: false,
  spiderfyOnMaxZoom: false,
  // No animation when clusters merge and split or when the fan opens: the fan still opens, at once. The animation forced
  // a layout on every level change and was what made zooming stutter the most (Codex review 10).
  animate: false,
  maxClusterRadius: clusterRadiusForZoom,
  spiderLegPolylineOptions: { weight: 1.5, color: '#14181C', opacity: 0.6 },
  iconCreateFunction: createClusterIcon,
});

// Two tweaks to markercluster 1.5.3 (version pinned in package.json) that use private functions; review them if it is
// upgraded. Measured in docs/revisiones/datos-10-fluidez.md.
// 1. On desktop it draws a quarter screen outside the view on each side, instead of a whole screen (nine screens of
//    clusters in the DOM). On the phone markercluster already adds no margin.
// 2. While dragging it completes the clusters every 150 ms instead of waiting for release: with little margin, a long
//    drag left the map empty until release. On the phone it fixes the same thing, which already happened.
const DESKTOP_OFFSCREEN_MARGIN = 0.25;
const DRAG_COMPLETION_INTERVAL_MS = 150;
type ClusterGroupInternals = {
  _getExpandedVisibleBounds(): Leaflet.LatLngBounds;
  _checkBoundsMaxLat(bounds: Leaflet.LatLngBounds): Leaflet.LatLngBounds;
  _moveEnd(): void;
  _mapBoundsInfinite: Leaflet.LatLngBounds;
  _inZoomAnimation: number;
  _map: Leaflet.Map | null;
  options: Leaflet.MarkerClusterGroupOptions;
};
const clusterGroupInternals = clusterGroup as unknown as ClusterGroupInternals;
clusterGroupInternals._getExpandedVisibleBounds = function (this: ClusterGroupInternals) {
  if (!this.options.removeOutsideVisibleBounds || !this._map) return this._mapBoundsInfinite;
  return this._checkBoundsMaxLat(this._map.getBounds().pad(L.Browser.mobile ? 0 : DESKTOP_OFFSCREEN_MARGIN));
};

// Only between the start of a drag and the end of its movement (inertia included), and never during a zoom: during a
// zoom markercluster changes level and _moveEnd would mix the stored level with the map's (Codex review 10).
let dragging = false;
let zooming = false;
let lastDragCompletionMs = 0;
function completeClustersWhileDragging(): void {
  if (!dragging || zooming || clusterGroupInternals._inZoomAnimation || !clusterGroupInternals._map) return;
  const nowMs = performance.now();
  if (nowMs - lastDragCompletionMs < DRAG_COMPLETION_INTERVAL_MS) return;
  lastDragCompletionMs = nowMs;
  clusterGroupInternals._moveEnd();
}

/**
 * The pin's drawing is written when the pin enters the map, not when its marker is created: of the thousands of markers
 * only a few dozen are on the map at a time, and each one is drawn as it is at that moment.
 */
class PinIcon extends L.DivIcon {
  constructor(private readonly point: MapPoint) {
    super({
      iconSize: [MIN_TOUCH_TARGET_PX, MIN_TOUCH_TARGET_PX],
      iconAnchor: [MIN_TOUCH_TARGET_PX / 2, MIN_TOUCH_TARGET_PX / 2],
    });
  }

  override createIcon(previousElement?: HTMLElement): HTMLElement {
    const stopNumber = routeStopNumber(this.point.id);
    const selectedClass = viewerState.selectedPointId === this.point.id ? ' es-elegido' : '';
    this.options.className = `pin${selectedClass}${stopNumber ? ' es-parada' : ''}`;
    this.options.html = `${renderMiniSticker(this.point)}${stopNumber ? `<span class="parada-numero" aria-hidden="true">${stopNumber}</span>` : ''}`;
    return super.createIcon(previousElement);
  }
}

const markersByPointId = new Map<string, PointMarker>();
/** What a tap on a pin does; main.ts sets it when installing the markers. */
let onPinTap: (pointId: string) => void = () => {};

function getOrCreateMarker(point: MapPoint): PointMarker {
  const existingMarker = markersByPointId.get(point.id);
  if (existingMarker) return existingMarker;
  const options = { icon: new PinIcon(point), keyboard: true, riseOnHover: true, pointId: point.id };
  const marker = L.marker(point.latLng, options) as PointMarker;
  marker.on('add', () => marker.getElement()?.setAttribute('aria-label', pinLabel(point)));
  marker.on('click', () => onPinTap(point.id));
  markersByPointId.set(point.id, marker);
  return marker;
}

const clusteredPointIds = new Set<string>();
/** Points whose marker is placed outside the clusters: the selected one and the stops of the route. */
const standalonePointIds = new Set<string>();

export function refreshPointMarker(point: MapPoint, { justStuck = false } = {}): void {
  const marker = markersByPointId.get(point.id);
  if (!marker) return;
  const isSelected = viewerState.selectedPointId === point.id;
  marker.setIcon(new PinIcon(point));
  marker.getElement()?.setAttribute('aria-label', pinLabel(point));
  if (isSelected) marker.setZIndexOffset(1000);
  else marker.setZIndexOffset(routeStopNumber(point.id) ? 500 : 0);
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

const isStandalone = (pointId: string): boolean =>
  pointId === viewerState.selectedPointId || viewerState.routeStopIds.includes(pointId);

const belongsInCluster = (point: MapPoint): boolean =>
  isShownByMissionFilter(point) &&
  !viewerState.hiddenGroupIds.has(point.groupId) &&
  !(viewerState.onlyMissing && viewerState.stuckIds.has(point.id)) &&
  (!viewerState.openCategoryId || point.categoryId === viewerState.openCategoryId) &&
  !isStandalone(point.id);

/** Stickers that were just stuck or removed: redraws their pins and, with "Solo lo que me falta", takes them in or out. */
export function refreshStuckMarkers(points: readonly MapPoint[], { justStuck = false } = {}): void {
  if (viewerState.onlyMissing) syncPointMarkers();
  for (const point of points) refreshPointMarker(point, { justStuck });
}

/** "Solo lo que me falta" changed: pins come in or out and the clusters that stay redraw their progress. */
export function syncOnlyMissing(): void {
  syncPointMarkers();
  clusterGroup.refreshClusters();
}

const MARKER_CREATION_SLICE_MS = 16;

/** Creates the markers the first sync will add, a few at a time, so creating thousands does not freeze the phone. */
export async function createInitialMarkers(): Promise<void> {
  let sliceStartMs = performance.now();
  for (const point of catalog.points) {
    if (belongsInCluster(point)) getOrCreateMarker(point);
    if (performance.now() - sliceStartMs < MARKER_CREATION_SLICE_MS) continue;
    await yieldToBrowser();
    sliceStartMs = performance.now();
  }
}

/** Brings the markers on the map in line with the filters and the selected point. */
export function syncPointMarkers(): void {
  if (chunkedAddInProgress) {
    syncRequestedDuringChunks = true;
    return;
  }
  for (const pointId of standalonePointIds) {
    if (isStandalone(pointId)) continue;
    const marker = markersByPointId.get(pointId);
    marker?.unbindTooltip();
    marker?.remove();
    standalonePointIds.delete(pointId);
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
  if (markersToAdd.length) {
    // Outside the map markercluster neither processes chunks nor reports the end: there is nothing to wait for.
    chunkedAddInProgress = leafletMap.hasLayer(clusterGroup);
    clusterGroup.addLayers(markersToAdd);
  }
  for (const pointId of [...viewerState.routeStopIds, viewerState.selectedPointId]) {
    if (!pointId || standalonePointIds.has(pointId) || isFaceDown(getPoint(pointId))) continue;
    getOrCreateMarker(getPoint(pointId)).addTo(leafletMap);
    standalonePointIds.add(pointId);
    // If this sync arrived late (it waited for a chunked add), selectPoint() is gone: the permanent label and the
    // selected look are set here (Codex review 10, N7).
    refreshPointMarker(getPoint(pointId));
  }
}

export function installPointMarkers(pinTapHandler: (pointId: string) => void): void {
  onPinTap = pinTapHandler;
  leafletMap.addLayer(clusterGroup);
  leafletMap.on({
    dragstart: () => (dragging = true),
    moveend: () => (dragging = false),
    zoomstart: () => (zooming = true),
    zoomend: () => (zooming = false),
    move: completeClustersWhileDragging,
  });
  clusterGroup.on('clusterclick', (event) => {
    const cluster = (event as Leaflet.LeafletEvent & { layer: Leaflet.MarkerCluster }).layer;
    const coveredHeight = getCoveredMapHeight();
    const zoomToFit = leafletMap.getBoundsZoom(cluster.getBounds(), false, L.point(80, 80 + coveredHeight));
    const maxZoom = leafletMap.getMaxZoom();
    const currentZoom = leafletMap.getZoom();
    const animate = !reducedMotionQuery.matches;
    if (currentZoom >= maxZoom) {
      cluster.spiderfy();
    } else if (zoomToFit <= currentZoom) {
      // The cluster already fits on screen. A big one is not fanned out: opening thousands of pins at once froze the
      // phone for seconds (3433 in Vice City). Zooming in on it splits it instead.
      if (cluster.getChildCount() <= MAX_SPIDERFY_MARKERS) cluster.spiderfy();
      else leafletMap.setView(cluster.getLatLng(), Math.min(currentZoom + 2, maxZoom), { animate });
    } else {
      leafletMap.fitBounds(cluster.getBounds(), {
        paddingTopLeft: [40, 40],
        paddingBottomRight: [40, 40 + coveredHeight],
        maxZoom,
        animate,
      });
    }
  });
}
