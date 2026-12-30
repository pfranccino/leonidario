import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  findNickname,
  readCachedRanking,
  readRanking,
  removeNickname,
  submitResult,
} from '../../src/server/guess/ranking-store';
import type { LatLng } from '../../src/viewer/data/points-model';
import { clearFirestoreEmulator } from './emulator-reset';

// The ranking of /adivina against the Firestore emulator.
const firestore = getFirestore(initializeApp({ projectId: 'demo-leonidario' }, 'emulator-guess-ranking'));
const guesses: LatLng[] = [[-1, 1]];
const player = (index: number): string => index.toString(16).padStart(32, '0');

beforeEach(clearFirestoreEmulator);

describe('submitResult', () => {
  it('orders the results and tells each one their place', async () => {
    await submitResult(firestore, 1, player(1), { apodo: 'Ana', puntos: 100 }, guesses);
    await submitResult(firestore, 1, player(2), { apodo: 'Beto', puntos: 300 }, guesses);
    const third = await submitResult(firestore, 1, player(3), { apodo: 'Cata', puntos: 200 }, guesses);
    expect(third).toEqual({ kind: 'saved', entry: { apodo: 'Cata', puntos: 200 }, rank: 2 });
    expect((await readRanking(firestore, 1)).map(({ apodo }) => apodo)).toEqual(['Beto', 'Cata', 'Ana']);
    expect(await readRanking(firestore, 2)).toEqual([]);
  });

  it('keeps the first result of each player', async () => {
    await submitResult(firestore, 1, player(1), { apodo: 'Ana', puntos: 100 }, guesses);
    const again = await submitResult(firestore, 1, player(1), { apodo: 'Otra', puntos: 25_000 }, guesses);
    expect(again).toEqual({ kind: 'saved', entry: { apodo: 'Ana', puntos: 100 }, rank: 1 });
    expect(await readRanking(firestore, 1)).toEqual([{ apodo: 'Ana', puntos: 100 }]);
  });

  it('does not lose results that arrive at the same time', async () => {
    await Promise.all(
      Array.from({ length: 12 }, (_, index) =>
        submitResult(firestore, 1, player(index), { apodo: `p${index}`, puntos: index }, guesses),
      ),
    );
    expect((await readRanking(firestore, 1)).map(({ puntos }) => puntos)).toEqual([
      11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0,
    ]);
  });
});

describe('readCachedRanking', () => {
  it('reads Firestore again only after a while', async () => {
    const now = Date.now();
    expect(await readCachedRanking(firestore, 9, now)).toEqual([]);
    await submitResult(firestore, 9, player(1), { apodo: 'Ana', puntos: 100 }, guesses);
    expect(await readCachedRanking(firestore, 9, now + 29_000)).toEqual([]);
    expect(await readCachedRanking(firestore, 9, now + 31_000)).toHaveLength(1);
  });
});

describe('removeNickname', () => {
  it('works with the connection of the scripts, which reads integers as BigInt', async () => {
    const scripts = getFirestore(initializeApp({ projectId: 'demo-leonidario' }, 'emulator-guess-ranking-scripts'));
    scripts.settings({ useBigInt: true });
    await submitResult(firestore, 1, player(1), { apodo: 'Ana', puntos: 300 }, guesses);
    await submitResult(firestore, 1, player(2), { apodo: 'Ana', puntos: 200 }, guesses);
    await submitResult(firestore, 1, player(3), { apodo: 'Beto', puntos: 100 }, guesses);
    expect(await findNickname(scripts, 1, 'Ana')).toContainEqual(expect.objectContaining({ puntos: 300 }));
    expect(await removeNickname(scripts, 1, 'Ana', 300)).toBe(1);
    expect(await readRanking(firestore, 1)).toEqual([
      { apodo: 'Ana', puntos: 200 },
      { apodo: 'Beto', puntos: 100 },
    ]);
  });

  it('with a score, leaves whoever has the same nickname', async () => {
    await submitResult(firestore, 1, player(1), { apodo: 'Ana', puntos: 300 }, guesses);
    await submitResult(firestore, 1, player(2), { apodo: 'Ana', puntos: 200 }, guesses);
    expect((await findNickname(firestore, 1, 'Ana')).map(({ puntos }) => puntos).sort()).toEqual([200, 300]);
    expect(await removeNickname(firestore, 1, 'Ana', 300)).toBe(1);
    expect(await readRanking(firestore, 1)).toEqual([{ apodo: 'Ana', puntos: 200 }]);
    expect(await removeNickname(firestore, 1, 'Ana', 1)).toBe(0);
  });

  it('keeps ties in order of arrival, also at the cut', async () => {
    await submitResult(firestore, 1, player(99), { apodo: 'Mala', puntos: 500 }, guesses);
    // Each one's id sorts before the previous one's.
    for (let index = 0; index < 53; index++)
      await submitResult(firestore, 1, player(90 - index), { apodo: `p${index}`, puntos: 100 }, guesses);
    await removeNickname(firestore, 1, 'Mala');
    expect((await readRanking(firestore, 1)).map(({ apodo }) => apodo)).toEqual(
      Array.from({ length: 50 }, (_, index) => `p${index}`),
    );
  });

  it('takes every result with that nickname out of the round and leaves the rest', async () => {
    await submitResult(firestore, 1, player(1), { apodo: 'Mala', puntos: 300 }, guesses);
    await submitResult(firestore, 1, player(2), { apodo: 'Ana', puntos: 200 }, guesses);
    await submitResult(firestore, 1, player(3), { apodo: 'Mala', puntos: 100 }, guesses);
    await submitResult(firestore, 2, player(1), { apodo: 'Mala', puntos: 50 }, guesses);
    expect(await removeNickname(firestore, 1, 'Mala')).toBe(2);
    expect(await readRanking(firestore, 1)).toEqual([{ apodo: 'Ana', puntos: 200 }]);
    expect(await readRanking(firestore, 2)).toHaveLength(1);
    const next = await submitResult(firestore, 1, player(4), { apodo: 'Beto', puntos: 150 }, guesses);
    expect(next).toMatchObject({ rank: 2 });
  });
});
