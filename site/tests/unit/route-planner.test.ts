import { describe, expect, it } from 'vitest';
import type { LatLng } from '../../src/viewer/data/points-model';
import { planRoute } from '../../src/viewer/album/route-planner';

const stopsAt = (...positions: LatLng[]) => positions.map((latLng, index) => ({ id: index, latLng }));

const routeLength = (start: LatLng, stops: readonly { latLng: LatLng }[]): number => {
  let position = start;
  let length = 0;
  for (const { latLng } of stops) {
    length += Math.hypot(latLng[0] - position[0], latLng[1] - position[1]);
    position = latLng;
  }
  return length;
};

const permutations = <Item>(items: readonly Item[]): Item[][] =>
  items.length <= 1
    ? [[...items]]
    : items.flatMap((item, index) =>
        permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]),
      );

// Repeatable positions: a failure can be run again with the same ones.
function pseudoRandomPositions(count: number, seed: number): LatLng[] {
  let state = seed;
  const next = (): number => {
    state = (state * 16807) % 2147483647;
    return (state % 1000) / 10;
  };
  return Array.from({ length: count }, (): LatLng => [next(), next()]);
}

describe('planRoute', () => {
  it('visits stops on a line in order, from the start', () => {
    const route = planRoute(stopsAt([0, 3], [0, 1], [0, 2]), [0, 0], 10);
    expect(route.map((stop) => stop.latLng[1])).toEqual([1, 2, 3]);
  });

  it('keeps only the nearest ones to the start', () => {
    const route = planRoute(stopsAt([0, 50], [0, 1], [0, 90], [0, -2]), [0, 0], 2);
    expect(route.map((stop) => stop.id).sort()).toEqual([1, 3]);
  });

  it('has nothing to plan without points, and leaves the received list as it was', () => {
    expect(planRoute([], [0, 0], 10)).toEqual([]);
    const candidates = stopsAt([0, 3], [0, 1]);
    planRoute(candidates, [0, 0], 10);
    expect(candidates.map((stop) => stop.id)).toEqual([0, 1]);
  });

  it('visits every stop once, also when several share the same place', () => {
    const route = planRoute(stopsAt([1, 1], [1, 1], [1, 1], [2, 2]), [0, 0], 10);
    expect(route.map((stop) => stop.id).sort()).toEqual([0, 1, 2, 3]);
  });

  it('stays within 25 % of the best possible order', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const stops = stopsAt(...pseudoRandomPositions(6, seed));
      const start: LatLng = [50, 50];
      const bestLength = Math.min(...permutations(stops).map((order) => routeLength(start, order)));
      expect(routeLength(start, planRoute(stops, start, 10))).toBeLessThanOrEqual(bestLength * 1.25);
    }
  });
});
