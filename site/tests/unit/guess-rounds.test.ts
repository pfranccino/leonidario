import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answerOf, parseRound, photoOf, ROUND_COUNT, type GuessScene } from '../../src/domain/guess/rounds';

const scene = (index: number): GuessScene => ({
  id: String(index).padStart(12, '0'),
  ancho: 1600,
  alto: 900,
  nombre: 'Un lugar',
  lugar: 'Un barrio',
  zona: 'vice-city',
  posicion: [-1, 1],
  real: 'Una calle',
  realPosicion: [25, -80],
  cerca: { id: 'punto-1', tipo: 'Un punto', metros: 20 },
  en: { nombre: 'A place', tipo: 'A point' },
});
const round = [1, 2, 3, 4, 5].map(scene);

describe('rounds', () => {
  it('gives the photo without a trace of the answer', () => {
    expect(Object.keys(photoOf(scene(1)))).toEqual(['id', 'ancho', 'alto']);
    expect({ ...photoOf(scene(1)), ...answerOf(scene(1)) }).toEqual(scene(1));
  });
  it('takes a full round', () => expect(parseRound(round)).toEqual(round));
  it.each([
    undefined,
    round.slice(1),
    [...round.slice(1), { ...scene(6), posicion: [1] }],
    [...round.slice(1), { ...scene(6), cerca: undefined }],
    [...round.slice(1), { ...scene(6), en: undefined }],
    // A gtadb.org code as the name of the photo would tell which place it is.
    [...round.slice(1), { ...scene(6), id: 'L2566' }],
  ])('rejects an incomplete one', (wrong) => expect(parseRound(wrong)).toBeNull());
});

// The answers and the photos are not in the repository (D-30): this runs where they were prepared.
const roundsFile = new URL('../../../map/adivina-privado/tandas.json', import.meta.url);
describe.runIf(existsSync(roundsFile))('the real rounds', () => {
  const rounds = existsSync(roundsFile) ? (JSON.parse(readFileSync(roundsFile, 'utf8')) as GuessScene[][]) : [];
  const scenes = rounds.flat();

  it('are complete, without repeated photos and with five zones each', () => {
    expect(rounds.length).toBeGreaterThanOrEqual(ROUND_COUNT);
    for (const scenesOfRound of rounds) {
      expect(parseRound(scenesOfRound)).not.toBeNull();
      expect(new Set(scenesOfRound.map(({ zona }) => zona)).size).toBe(5);
    }
    expect(new Set(scenes.map(({ id }) => id)).size).toBe(scenes.length);
    expect(new Set(scenes.map(({ posicion }) => posicion.join())).size).toBe(scenes.length);
  });

  it('only send people to points that exist', () => {
    const leonida = JSON.parse(readFileSync(new URL('../../src/data/leonida.json', import.meta.url), 'utf8')) as {
      puntos: [string, ...unknown[]][];
    };
    const pointIds = new Set(leonida.puntos.map(([id]) => id));
    expect(scenes.filter(({ cerca }) => !pointIds.has(cerca.id))).toEqual([]);
  });

  it('have the photo of every scene', () => {
    const photosFolder = new URL('../../../map/fotos-adivina/v2/', import.meta.url);
    expect(scenes.filter(({ id }) => !existsSync(new URL(`${id}.webp`, photosFolder)))).toEqual([]);
  });
});
