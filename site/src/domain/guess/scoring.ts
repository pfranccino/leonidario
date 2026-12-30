// Points and round of the day of the guessing game. Pure: no network and no DOM.

export const MAX_POINTS = 5000;
/** Up to here the guess counts as exact: about the size of a building. */
const EXACT_DISTANCE_M = 50;
/** Every this many metres the points drop to about a third (e). Leonida is about 14 km wide and 20 km tall. */
const DECAY_DISTANCE_M = 2500;

export function pointsForDistance(meters: number): number {
  if (meters <= EXACT_DISTANCE_M) return MAX_POINTS;
  return Math.round(MAX_POINTS * Math.exp(-(meters - EXACT_DISTANCE_M) / DECAY_DISTANCE_M));
}

const MS_PER_DAY = 86_400_000;
const FIRST_DAY = Date.UTC(2026, 11, 29);

/** Days since the first round, by the calendar of whoever plays: the round changes at their midnight. */
export function dayNumber(now: Date): number {
  return Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - FIRST_DAY) / MS_PER_DAY);
}

/** Somewhere it is already tomorrow and somewhere it is still yesterday: the server takes the day before and after too. */
export function isDayInPlay(day: number, nowMs: number): boolean {
  return Number.isInteger(day) && Math.abs(day - Math.floor((nowMs - FIRST_DAY) / MS_PER_DAY)) <= 1;
}

/** Round for a day, going back to the first one after the last. */
export function roundIndexForDay(day: number, roundCount: number): number {
  return ((day % roundCount) + roundCount) % roundCount;
}
