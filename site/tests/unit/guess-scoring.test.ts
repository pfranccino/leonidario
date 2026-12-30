import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import guessData from '../../src/data/adivina-escenas.json';
import { dayNumber, MAX_POINTS, pointsForDistance, roundIndexForDay } from '../../src/domain/guess/scoring';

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

describe('round of the day', () => {
  it('changes at local midnight and starts over after the last round', () => {
    expect(dayNumber(new Date(2026, 11, 29, 23, 59))).toBe(0);
    expect(dayNumber(new Date(2026, 11, 30, 0, 0))).toBe(1);
    expect(dayNumber(new Date(2027, 3, 4, 12))).toBe(96);
    expect([0, 1, 2, 3, -1].map((day) => roundIndexForDay(day, 3))).toEqual([0, 1, 2, 0, 2]);
  });
});

describe('scenes', () => {
  const scenes = guessData.tandas.flat();

  it('has five different photos per round, none repeated', () => {
    expect(guessData.tandas.every((round) => round.length === 5)).toBe(true);
    expect(new Set(scenes.map((scene) => scene.id)).size).toBe(scenes.length);
  });

  it('only sends people to points that exist', () => {
    const leonida = JSON.parse(readFileSync(new URL('../../src/data/leonida.json', import.meta.url), 'utf8')) as {
      puntos: [string, ...unknown[]][];
    };
    const pointIds = new Set(leonida.puntos.map(([id]) => id));
    expect(scenes.filter((scene) => !pointIds.has(scene.cerca.id))).toEqual([]);
  });

  // The photos are not in the repository: this runs where they were prepared.
  const photosFolder = new URL('../../../map/fotos-adivina/v1/', import.meta.url);
  it.runIf(existsSync(photosFolder))('has the photo of every scene', () => {
    expect(scenes.filter((scene) => !existsSync(new URL(`${scene.id}.webp`, photosFolder)))).toEqual([]);
  });
});
