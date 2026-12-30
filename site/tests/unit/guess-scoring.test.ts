import { describe, expect, it } from 'vitest';
import { MAX_POINTS, pointsForDistance } from '../../src/domain/guess/scoring';

describe('points of a guess', () => {
  it('gives the maximum on the building itself and less the farther it is', () => {
    expect(pointsForDistance(0)).toBe(MAX_POINTS);
    expect(pointsForDistance(50)).toBe(MAX_POINTS);
    const points = [51, 300, 1000, 5000, 20_000].map(pointsForDistance);
    expect(points).toEqual([...points].sort((left, right) => right - left));
    expect(points.at(-1)).toBeLessThan(10);
    expect(Math.min(...points)).toBeGreaterThanOrEqual(0);
  });
});
