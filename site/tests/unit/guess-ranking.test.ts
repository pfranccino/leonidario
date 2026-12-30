import { describe, expect, it } from 'vitest';
import guessData from '../../src/data/adivina-escenas.json';
import { parseNickname } from '../../src/domain/guess/nickname';
import {
  addToRanking,
  parseSubmission,
  RANKING_SIZE,
  totalPointsOf,
  withOwnEntry,
} from '../../src/domain/guess/ranking';
import { isDayInPlay } from '../../src/domain/guess/scoring';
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
  it.each(['Tami', 'ñandú', 'nico.vc', 'Fran 88', 'computadora', 'Picolo', 'pajarito', 'Analía'])(
    'takes %s',
    (name) => {
      expect(parseNickname(name)).toBe(name);
    },
  );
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
    'Leonidario',
    7,
    null,
  ])('rejects %s', (name) => {
    expect(parseNickname(name)).toBeNull();
  });
});

describe('parseSubmission', () => {
  const body = { dia: 3, jugador: PLAYER, apodo: 'Ana', intentos: guesses };
  it('takes a full round', () => expect(parseSubmission(body, 5)).toEqual(body));
  it.each([
    null,
    { ...body, dia: 1.5 },
    { ...body, jugador: '../otro' },
    { ...body, intentos: guesses.slice(1) },
    { ...body, intentos: [...guesses.slice(1), [NaN, 1]] },
    { ...body, intentos: [...guesses.slice(1), ['1', 1]] },
  ])('rejects a wrong shape', (wrong) => expect(parseSubmission(wrong, 5)).toBeNull());
});

describe('ranking', () => {
  const entry = (puntos: number, apodo = `p${puntos}`) => ({ apodo, puntos });
  it('gives the full score to exact guesses', () => {
    for (const round of guessData.tandas) {
      expect(round).toHaveLength(5);
      const answers = round.map(({ posicion }) => posicion as LatLng);
      expect(totalPointsOf(answers, answers)).toBe(25_000);
    }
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

describe('isDayInPlay', () => {
  const now = Date.UTC(2027, 0, 3, 12);
  it('takes the days that exist somewhere in the world', () => {
    expect([3, 4, 5, 6, 7, 5.5, NaN].map((day) => isDayInPlay(day, now))).toEqual([
      false,
      true,
      true,
      true,
      false,
      false,
      false,
    ]);
  });
});
