// Leaflet 1.9 (BSD-2-Clause) y Leaflet.markercluster 1.5 (MIT), desde npm y empaquetados con el resto del visor.
// Leaflet se publica en window.L y markercluster se cuelga de ese mismo objeto, así que el visor usa el global:
// una importación con nombre vería a Leaflet sin las pilas. El orden de las dos importaciones importa.
import 'leaflet';
import 'leaflet.markercluster';
import type * as Leaflet from 'leaflet';

export const L = (globalThis as unknown as { L: typeof Leaflet }).L;
export type { Leaflet };
