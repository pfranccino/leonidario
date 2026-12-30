// From the points frame (D-07) to the game's coordinates, and distances. Pure: the server uses it without Leaflet.
import type { LatLng } from '../../viewer/data/points-model';

/** map/calibracion_ogm.json: lng = ax·x + bx; lat = −(ay·y + by), with x and y in units of 32 m. */
export const CALIBRATION = {
  ax: 0.7200007934700862,
  bx: -123.61465168388148,
  ay: 0.7270032539678729,
  by: -125.77362746627247,
};

const METERS_PER_GAME_UNIT = 32;
/** Straight-line distance in the game, in metres. */
export const distanceInMeters = (from: LatLng, to: LatLng): number =>
  METERS_PER_GAME_UNIT * Math.hypot((from[1] - to[1]) / CALIBRATION.ax, (from[0] - to[0]) / CALIBRATION.ay);
