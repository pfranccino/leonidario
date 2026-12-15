// Leaflet 1.9 (BSD-2-Clause) and Leaflet.markercluster 1.5 (MIT), from npm and bundled with the rest of the viewer.
// Leaflet publishes itself on window.L and markercluster hangs off that same object, so the viewer uses the global:
// a named import would see Leaflet without the clusters. The order of the two imports matters.
import 'leaflet';
import 'leaflet.markercluster';
import type * as Leaflet from 'leaflet';

export const L = (globalThis as unknown as { L: typeof Leaflet }).L;
export type { Leaflet };
