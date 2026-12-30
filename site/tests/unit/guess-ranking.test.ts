import { describe, expect, it } from 'vitest';
import { parseNickname } from '../../src/domain/guess/nickname';
import {
  addToRanking,
  parseGuess,
  parseSubmission,
  RANKING_SIZE,
  totalPointsOf,
  withOwnEntry,
} from '../../src/domain/guess/ranking';
import type { LatLng } from '../../src/viewer/data/points-model';

const PLAYER = 'a'.repeat(32);
const guesses: LatLng[] = [
  [-1, 1],
  [-2, 2],
  [-3, 3],
  [-4, 4],
  [-5, 5],
];

describe('parseNickname', () => {
  it.each([
    'Tami',
    'ñandú',
    'nico.vc',
    'Fran 88',
    'computadora',
    'Picolo',
    'pajarito',
    'Analía',
    'Cassie',
    'Peacock',
    'Essex',
    'Classic',
    'Ana L',
    'Anna L',
    'Penne',
    'Ignazio',
    'therapist',
    'Nigeria',
  ])('takes %s', (name) => {
    expect(parseNickname(name)).toBe(name);
  });
  it('trims and joins spaces', () => expect(parseNickname('  Ana   P ')).toBe('Ana P'));
  it.each([
    '',
    'a',
    'x'.repeat(17),
    '<b>hola</b>',
    '@ana',
    'puta',
    'PUT4',
    'p.u.t.a',
    'puuuta',
    'mi3rda',
    'asshole',
    'big a55',
    'pussyy',
    'niggger',
    'bulllshit',
    'gonorrrea',
    'puuuta loca',
    'pu ta',
    'hijo de puta',
    'nazi 88',
    'Leonidario',
    7,
    null,
  ])('rejects %s', (name) => {
    expect(parseNickname(name)).toBeNull();
  });
});

describe('parseSubmission', () => {
  const body = { tanda: 3, jugador: PLAYER, apodo: 'Ana', intentos: guesses };
  it('takes a full round', () => expect(parseSubmission(body)).toEqual(body));
  it.each([
    null,
    { ...body, tanda: 1.5 },
    { ...body, tanda: 0 },
    { ...body, tanda: 11 },
    { ...body, jugador: '../otro' },
    { ...body, intentos: guesses.slice(1) },
    { ...body, intentos: [...guesses.slice(1), [NaN, 1]] },
    { ...body, intentos: [...guesses.slice(1), ['1', 1]] },
  ])('rejects a wrong shape', (wrong) => expect(parseSubmission(wrong)).toBeNull());
});

describe('parseGuess', () => {
  const body = { tanda: 3, foto: 4, intento: [-1, 1] };
  it('takes a guess', () => expect(parseGuess(body)).toEqual({ tanda: 3, foto: 4 }));
  it.each([
    null,
    { tanda: 3, foto: 4 },
    { ...body, tanda: 11 },
    { ...body, foto: 5 },
    { ...body, foto: '0' },
    { ...body, intento: [1] },
  ])('gives nothing without a real guess', (wrong) => expect(parseGuess(wrong)).toBeNull());
});

describe('ranking', () => {
  const entry = (puntos: number, apodo = `p${puntos}`) => ({ apodo, puntos });
  it('gives the full score to exact guesses', () => {
    expect(totalPointsOf(guesses, guesses)).toBe(25_000);
  });
  it('orders by points and leaves the first to arrive above on a tie', () => {
    const list = addToRanking([entry(30), entry(20, 'primera'), entry(10)], entry(20, 'segunda'));
    expect(list.map(({ apodo }) => apodo)).toEqual(['p30', 'primera', 'segunda', 'p10']);
  });
  it('keeps its size and returns the same list to whoever does not get in', () => {
    const full = Array.from({ length: RANKING_SIZE }, (_, index) => entry(1000 - index));
    expect(addToRanking(full, entry(1))).toBe(full);
    expect(addToRanking(full, entry(2000))).toHaveLength(RANKING_SIZE);
  });
  it('adds the own result only if the cached list does not bring it', () => {
    const own = entry(20, 'yo');
    expect(withOwnEntry([entry(30)], own)).toEqual([entry(30), own]);
    expect(withOwnEntry([entry(30), own], own)).toEqual([entry(30), own]);
  });
});
