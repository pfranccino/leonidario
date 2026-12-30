// The points frame, its conversion to the game's coordinates and distances. Apart from map-view.ts so a page with a map
// of its own (/adivina) can use them without starting the viewer.
import { CALIBRATION, distanceInMeters } from '../../domain/map/calibration';
import { L } from './leaflet-global';

// The points frame: pixels of zoom 3 of the first base map (the cropped poster), divided by 8. The data stores lat and
// lng in this frame (D-07), so it does not change even if the map image changes.
const FRAME_WIDTH = 2611;
const FRAME_HEIGHT = 3647;
export const mapBounds = L.latLngBounds([
  [-FRAME_HEIGHT / 8, 0],
  [0, FRAME_WIDTH / 8],
]);

// The tiles (gtadb.org, same as Open GTA 6 Map) use game coordinates: 1024 units per side at zoom 0, one unit = 32 m.
// This coordinate system maps the points frame to those units with map/calibracion_ogm.json
// (lng = ax·x + bx; lat = −(ay·y + by)), the exact inverse of the import: the points do not move. At zoom z, one unit
// measures 2^z px.
export const gameCoordinateSystem = L.extend({}, L.CRS.Simple, {
  transformation: new L.Transformation(
    1 / CALIBRATION.ax,
    -CALIBRATION.bx / CALIBRATION.ax,
    -1 / CALIBRATION.ay,
    -CALIBRATION.by / CALIBRATION.ay,
  ),
});
// A game unit/32 measures 0.72 of the frame's units: the same framing sits half a zoom lower.
// equivalentZoom(z) gives the zoom that shows the same as zoom z of the old frame; that is how the numbers below read.
const ZOOM_OFFSET = Math.log2(Math.sqrt(CALIBRATION.ax * CALIBRATION.ay));
export const equivalentZoom = (frameZoom: number): number => frameZoom + ZOOM_OFFSET;

export { distanceInMeters };
