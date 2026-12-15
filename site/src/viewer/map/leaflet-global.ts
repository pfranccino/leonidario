// Leaflet 1.9 (BSD-2-Clause) and Leaflet.markercluster 1.5 (MIT), from npm and bundled with the rest of the viewer.
// Leaflet publishes itself on window.L and markercluster hangs off that same object, so the viewer uses the global:
// a named import would see Leaflet without the clusters. The order of the two imports matters.
import 'leaflet';
import 'leaflet.markercluster';
import type * as Leaflet from 'leaflet';
import { activeExperiments } from '../core/performance-experiments';

export const L = (globalThis as unknown as { L: typeof Leaflet }).L;
export type { Leaflet };

if (activeExperiments.has('2d')) {
  // EXPERIMENT: pins are positioned with a 2D translate (no layer of their own per pin).
  type MarkerWithPosition = Leaflet.Marker & {
    _icon?: HTMLElement & { _leaflet_pos?: Leaflet.Point };
    _zIndex: number;
    _resetZIndex(): void;
  };
  const markerPrototype = L.Marker.prototype as unknown as { _setPos(position: Leaflet.Point): void };
  markerPrototype._setPos = function (this: MarkerWithPosition, position: Leaflet.Point) {
    if (this._icon) {
      this._icon._leaflet_pos = position;
      this._icon.style.transform = `translate(${position.x}px,${position.y}px)`;
    }
    this._zIndex = position.y + (this.options.zIndexOffset ?? 0);
    this._resetZIndex();
  };
}
