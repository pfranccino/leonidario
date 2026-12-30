import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeEach, expect, it } from 'vitest';
import type { GuessScene } from '../../src/domain/guess/rounds';
import { readRound, writeRounds } from '../../src/server/guess/rounds-store';
import { clearFirestoreEmulator } from './emulator-reset';

// The photos and answers of /adivina against the Firestore emulator.
const firestore = getFirestore(initializeApp({ projectId: 'demo-leonidario' }, 'emulator-guess-rounds'));
const roundNamed = (nombre: string): GuessScene[] =>
  Array.from({ length: 5 }, (_, index) => ({
    id: String(index).padStart(12, '0'),
    ancho: 1600,
    alto: 900,
    nombre,
    lugar: '',
    zona: 'vice-city',
    posicion: [-1.5, 1],
    real: 'Una calle',
    realPosicion: [25, -80],
    cerca: { id: 'punto-1', tipo: 'Un punto', metros: 20 },
    en: { nombre, tipo: 'A point' },
  }));

beforeEach(clearFirestoreEmulator);

it('gives back each round as it was uploaded and keeps it for five minutes', async () => {
  await writeRounds(firestore, [roundNamed('Uno'), roundNamed('Dos')]);
  expect(await readRound(firestore, 2, 0)).toEqual(roundNamed('Dos'));
  await writeRounds(firestore, [roundNamed('Uno'), roundNamed('Otro')]);
  expect(await readRound(firestore, 2, 299_999)).toEqual(roundNamed('Dos'));
  expect(await readRound(firestore, 2, 300_000)).toEqual(roundNamed('Otro'));
});

it('fails if the round is missing, instead of showing half a game', async () => {
  await expect(readRound(firestore, 7, 0)).rejects.toThrow('Falta la tanda 7');
});
