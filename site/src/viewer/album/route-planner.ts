// Order of a route: which points to visit and in what order, by straight-line distance. Pure, without the viewer.
import type { LatLng } from '../data/points-model';

const distanceBetween = (from: LatLng, to: LatLng): number => Math.hypot(from[0] - to[0], from[1] - to[1]);

/** Smaller gains are rounding noise: accepting them could swap the same two stretches forever. */
const MINIMUM_GAIN = 1e-9;

/** Always goes to the nearest stop not visited yet. */
function orderByNearestNeighbour<Stop extends { latLng: LatLng }>(stops: readonly Stop[], start: LatLng): Stop[] {
  const remaining = [...stops];
  const ordered: Stop[] = [];
  let position = start;
  while (remaining.length) {
    const distances = remaining.map((stop) => distanceBetween(position, stop.latLng));
    const [nextStop] = remaining.splice(distances.indexOf(Math.min(...distances)), 1);
    if (!nextStop) break;
    ordered.push(nextStop);
    position = nextStop.latLng;
  }
  return ordered;
}

/** What the route gains by visiting the stretch from firstIndex to lastIndex backwards. */
function gainOfReversing(path: readonly LatLng[], start: LatLng, firstIndex: number, lastIndex: number): number {
  const first = path[firstIndex];
  const last = path[lastIndex];
  if (!first || !last) return 0;
  const previous = path[firstIndex - 1] ?? start;
  const next = path[lastIndex + 1];
  const currentLength = distanceBetween(previous, first) + (next ? distanceBetween(last, next) : 0);
  const reversedLength = distanceBetween(previous, last) + (next ? distanceBetween(first, next) : 0);
  return currentLength - reversedLength;
}

/** 2-opt: reverses stretches while that shortens the route, which removes the crossings the nearest neighbour leaves. */
function removeCrossings<Stop extends { latLng: LatLng }>(stops: readonly Stop[], start: LatLng): Stop[] {
  let route = [...stops];
  let improved = true;
  while (improved) {
    improved = false;
    for (let firstIndex = 0; firstIndex < route.length - 1; firstIndex += 1) {
      for (let lastIndex = firstIndex + 1; lastIndex < route.length; lastIndex += 1) {
        const path = route.map((stop) => stop.latLng);
        if (gainOfReversing(path, start, firstIndex, lastIndex) <= MINIMUM_GAIN) continue;
        const reversedStretch = route.slice(firstIndex, lastIndex + 1).reverse();
        route = [...route.slice(0, firstIndex), ...reversedStretch, ...route.slice(lastIndex + 1)];
        improved = true;
      }
    }
  }
  return route;
}

/** The nearest points to the start, at most maxStops, in a short visiting order. */
export function planRoute<Stop extends { latLng: LatLng }>(
  candidates: readonly Stop[],
  start: LatLng,
  maxStops: number,
): Stop[] {
  const nearest = [...candidates]
    .sort((left, right) => distanceBetween(start, left.latLng) - distanceBetween(start, right.latLng))
    .slice(0, maxStops);
  return removeCrossings(orderByNearestNeighbour(nearest, start), start);
}
