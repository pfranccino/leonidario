// Points of the guessing game. Pure: no network and no DOM.

export const MAX_POINTS = 5000;
/** Up to here the guess counts as exact: about the size of a building. */
const EXACT_DISTANCE_M = 50;
/** Every this many metres the points drop to about a third (e). Leonida is about 14 km wide and 20 km tall. */
const DECAY_DISTANCE_M = 2500;

export function pointsForDistance(meters: number): number {
  if (meters <= EXACT_DISTANCE_M) return MAX_POINTS;
  return Math.round(MAX_POINTS * Math.exp(-(meters - EXACT_DISTANCE_M) / DECAY_DISTANCE_M));
}
