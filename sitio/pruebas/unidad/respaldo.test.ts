import { initializeApp } from 'firebase-admin/app';
import { GeoPoint, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { deserializar, serializar } from '../../src/lib/respaldo';

// Sin red: la instancia solo se usa para construir referencias.
const db = getFirestore(initializeApp({ projectId: 'demo-unidad' }, 'unidad-respaldo'));

describe('formato del respaldo', () => {
  it('guarda y reconstruye cada tipo de Firestore', () => {
    const original = {
      texto: 'Vice City',
      numero: 42.5,
      raros: [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
      nulo: null,
      sino: true,
      fecha: new Timestamp(1796600000, 123456789),
      lugar: new GeoPoint(-33.45, -70.66),
      ref: db.doc('pois/abc'),
      bytes: Buffer.from([0, 1, 254, 255]),
      anidado: { lista: [1, { a: 'b' }], vacio: {} },
    };
    const json = JSON.parse(JSON.stringify(serializar(original)));
    const vuelta = deserializar(json, db) as typeof original;
    expect(vuelta.texto).toBe('Vice City');
    expect(vuelta.numero).toBe(42.5);
    expect(vuelta.raros[0]).toBeNaN();
    expect(vuelta.raros.slice(1)).toEqual([Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]);
    expect(vuelta.nulo).toBeNull();
    expect(vuelta.sino).toBe(true);
    expect((vuelta.fecha as Timestamp).isEqual(original.fecha)).toBe(true);
    expect((vuelta.lugar as GeoPoint).isEqual(original.lugar)).toBe(true);
    expect(vuelta.ref.path).toBe('pois/abc');
    expect(Buffer.from(vuelta.bytes).equals(original.bytes)).toBe(true);
    expect(vuelta.anidado).toEqual({ lista: [1, { a: 'b' }], vacio: {} });
  });

  it('no confunde un mapa del usuario con un tipo especial', () => {
    const original = { truco: { $fecha: 'no es una fecha' }, otro: { $ref: 'tampoco' } };
    const vuelta = deserializar(JSON.parse(JSON.stringify(serializar(original))), db);
    expect(vuelta).toEqual(original);
  });

  it('rechaza lo que no sabe guardar', () => {
    expect(() => serializar(() => 1)).toThrow(/no sabe guardar/);
  });
});
