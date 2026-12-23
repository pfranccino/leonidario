// The line that joins the stops of a route. Solid: dashed means "something is missing here" (DESIGN.md).
import type { MapPoint } from '../data/points-model';
import { L, type Leaflet } from './leaflet-global';
import { leafletMap } from './map-view';

// Ink over a white edge reads on every tile, and it does not change with the theme, like the pins.
const EDGE_STYLE = { color: '#ffffff', weight: 6, opacity: 0.9, interactive: false };
const LINE_STYLE = { color: '#14181c', weight: 2.5, opacity: 1, interactive: false };

let routeLine: Leaflet.LayerGroup | null = null;

export function drawRouteLine(stops: readonly MapPoint[]): void {
  routeLine?.remove();
  routeLine = null;
  if (stops.length < 2) return;
  const path = stops.map((stop) => stop.latLng);
  routeLine = L.layerGroup([L.polyline(path, EDGE_STYLE), L.polyline(path, LINE_STYLE)]).addTo(leafletMap);
}
