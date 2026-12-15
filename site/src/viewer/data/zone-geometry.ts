import type { LatLng } from './points-model';

// The same test the importer uses (import_sources.py, zona_de), so a point and the map never disagree on the zone:
// a ray towards the east; on an exact edge, the zone of the nearest vertex.
export function isInsidePolygon(lat: number, lng: number, polygon: readonly LatLng[]): boolean {
  let inside = false;
  for (let index = 0; index < polygon.length; index++) {
    const start = polygon[index];
    const end = polygon[(index + 1) % polygon.length];
    if (!start || !end) continue;
    const [startLat, startLng] = start;
    const [endLat, endLng] = end;
    if (startLat > lat !== endLat > lat) {
      const crossingLng = startLng + ((lat - startLat) / (endLat - startLat)) * (endLng - startLng);
      if (lng < crossingLng) inside = !inside;
    }
  }
  return inside;
}

/** Index of the zone that contains the point, or the zone of the nearest vertex if it falls in none. */
export function findZoneIndexAt(lat: number, lng: number, polygons: readonly (readonly LatLng[])[]): number {
  const containingIndex = polygons.findIndex((polygon) => isInsidePolygon(lat, lng, polygon));
  if (containingIndex >= 0) return containingIndex;
  let nearestZoneIndex = 0;
  let nearestSquaredDistance = Infinity;
  polygons.forEach((polygon, zoneIndex) => {
    for (const [vertexLat, vertexLng] of polygon) {
      const squaredDistance = (lat - vertexLat) ** 2 + (lng - vertexLng) ** 2;
      if (squaredDistance < nearestSquaredDistance) {
        nearestSquaredDistance = squaredDistance;
        nearestZoneIndex = zoneIndex;
      }
    }
  });
  return nearestZoneIndex;
}
