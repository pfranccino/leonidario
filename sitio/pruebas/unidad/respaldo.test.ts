import { initializeApp } from 'firebase-admin/app';
import { FieldValue, GeoPoint, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import {
  MAX_BYTES_POR_LOTE,
  MAX_DOCS_POR_LOTE,
  deserializar,
  diferencia,
  partirEnLotes,
  serializar,
  sinCuentasBorradas,
  uidsEnRespaldo,
  validar,
  type Respaldo,
} from '../../src/lib/respaldo';

// Sin red: la instancia solo se usa para construir referencias y vectores.
const db = getFirestore(initializeApp({ projectId: 'demo-unidad' }, 'unidad-respaldo'));
const ida = (v: unknown) => deserializar(JSON.parse(JSON.stringify(serializar(v))), db);

describe('formato del respaldo', () => {
  it('guarda y reconstruye cada tipo de Firestore, con su tipo y su valor', () => {
    const original = {
      texto: 'Vice City',
      numero: 42.5,
      raros: [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
      nulo: null,
      sino: true,
      grande: 9007199254740993n, // más que Number.MAX_SAFE_INTEGER
      negativo: -9223372036854775808n,
      fecha: new Timestamp(1796600000, 123456789),
      lugar: new GeoPoint(-33.45, -70.66),
      ref: db.doc('pois/abc'),
      vector: FieldValue.vector([0.5, -1, 3]),
      bytes: Buffer.from([0, 1, 254, 255]),
      anidado: { lista: [1, { a: 'b' }], vacio: {} },
    };
    const vuelta = ida(original);
    expect(diferencia(original, vuelta)).toBeNull();
    expect(typeof (vuelta as typeof original).grande).toBe('bigint');
    expect((vuelta as typeof original).grande).toBe(9007199254740993n);
  });

  it('no confunde un mapa del usuario con un tipo especial', () => {
    const original = { truco: { $fecha: 'no es una fecha' }, otro: { $ref: 'tampoco' } };
    expect(ida(original)).toEqual(original);
  });

  it('rechaza clases que no sabe guardar en vez de convertirlas en mapas', () => {
    class Rara {
      x = 1;
    }
    expect(() => serializar({ a: new Rara() })).toThrow(/no sabe guardar: Rara/);
    expect(() => serializar(new Map())).toThrow(/no sabe guardar: Map/);
    expect(() => serializar(() => 1)).toThrow(/no sabe guardar/);
  });

  it('rechaza etiquetas mal formadas o desconocidas', () => {
    expect(() => deserializar({ $entero: '12.5' }, db)).toThrow(/\$entero inválido/);
    expect(() => deserializar({ $fecha: { s: 'x' } }, db)).toThrow(/\$fecha inválida/);
    expect(() => deserializar({ $geo: [1] }, db)).toThrow(/\$geo inválido/);
    expect(() => deserializar({ $vector: ['a'] }, db)).toThrow(/\$vector inválido/);
    expect(() => deserializar({ $numero: '7' }, db)).toThrow(/\$numero inválido/);
    expect(() => deserializar({ $inventado: 1 }, db)).toThrow(/Etiqueta desconocida/);
  });
});

describe('diferencia', () => {
  it('distingue un vector de un mapa con sus mismos números', () => {
    expect(diferencia({ v: FieldValue.vector([1, 2]) }, { v: { _values: [1, 2] } })).toMatch(/clases distintas/);
  });
  it('distingue un entero grande de su versión redondeada', () => {
    expect(diferencia(9007199254740993n, 9007199254740992n)).not.toBeNull();
    expect(diferencia(9007199254740993n, 9007199254740992)).toMatch(/tipos distintos/);
  });
  it('acepta NaN igual a NaN y fechas iguales', () => {
    expect(diferencia(Number.NaN, Number.NaN)).toBeNull();
    expect(diferencia(new Timestamp(1, 2), new Timestamp(1, 2))).toBeNull();
    expect(diferencia(new Timestamp(1, 2), new Timestamp(1, 3))).not.toBeNull();
  });
});

describe('validar, antes de escribir', () => {
  const base = { formato: 1, proyecto: 'demo', creado: 'hoy' };
  it('acepta un respaldo correcto y devuelve los datos reconstruidos', () => {
    const listos = validar(db, { ...base, documentos: [{ ruta: 'pois/a', datos: { n: { $entero: '5' } } }] });
    expect(listos[0]?.datos['n']).toBe(5n);
  });
  it('rechaza estructura, rutas, duplicados y valores inválidos, indicando el documento', () => {
    expect(() => validar(db, null)).toThrow(/no es un objeto/);
    expect(() => validar(db, { ...base, formato: 2, documentos: [] })).toThrow(/Formato/);
    expect(() => validar(db, { formato: 1, documentos: [] })).toThrow(/proyecto o fecha/);
    expect(() => validar(db, { ...base, documentos: [{ ruta: 'pois', datos: {} }] })).toThrow(/Documento 0/);
    const doble = [
      { ruta: 'pois/a', datos: {} },
      { ruta: 'pois/a', datos: {} },
    ];
    expect(() => validar(db, { ...base, documentos: doble })).toThrow(/ruta repetida/);
    const malo = [
      { ruta: 'pois/a', datos: {} },
      { ruta: 'pois/b', datos: { f: { $fecha: 'mal' } } },
    ];
    expect(() => validar(db, { ...base, documentos: malo })).toThrow(/Documento 1 \(pois\/b\)/);
  });
});

describe('partirEnLotes', () => {
  it('corta por cantidad de documentos', () => {
    const lotes = partirEnLotes(
      Array.from({ length: 850 }, (_, i) => i),
      () => 1,
    );
    expect(lotes.map((l) => l.length)).toEqual([MAX_DOCS_POR_LOTE, MAX_DOCS_POR_LOTE, 50]);
  });
  it('corta por tamaño aunque haya pocos documentos', () => {
    const peso = 30 * 1024; // 400 de estos son unos 11,7 MiB, más que el límite de Firestore
    const lotes = partirEnLotes(
      Array.from({ length: 400 }, (_, i) => i),
      () => peso,
    );
    expect(lotes.length).toBeGreaterThan(1);
    for (const l of lotes) expect(l.length * peso).toBeLessThanOrEqual(MAX_BYTES_POR_LOTE);
  });
  it('un documento más grande que el tope igual va, solo en su lote', () => {
    expect(partirEnLotes(['a', 'b'], () => MAX_BYTES_POR_LOTE + 1)).toEqual([['a'], ['b']]);
  });
});

describe('respaldo sin cuentas borradas (D-16)', () => {
  const respaldo: Respaldo = {
    formato: 1,
    proyecto: 'demo',
    creado: '2026-12-09',
    documentos: [
      { ruta: 'usuarios/viva', datos: { rol: null } },
      { ruta: 'progreso/viva', datos: { v: 1 } },
      { ruta: 'usuarios/borrada', datos: { rol: null } },
      { ruta: 'progreso/borrada', datos: { v: 1 } },
      { ruta: 'usuarios/borrada/sub/x', datos: {} },
      { ruta: 'pois/a', datos: { titulo: 'A' } },
      { ruta: 'auditoria/1', datos: { uid: 'borrada' } },
    ],
  };
  it('encuentra las cuentas del respaldo', () => expect(uidsEnRespaldo(respaldo).sort()).toEqual(['borrada', 'viva']));
  it('quita solo los documentos personales de las cuentas que ya no existen', () => {
    expect(sinCuentasBorradas(respaldo, new Set(['viva'])).documentos.map((d) => d.ruta)).toEqual([
      'usuarios/viva',
      'progreso/viva',
      'pois/a',
      'auditoria/1',
    ]);
  });
});
