import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Lote } from '../../src/lib/progreso/protocolo';
import { escriturasAbiertas, leer, MAX_LOTES_POR_MINUTO, procesar } from '../../src/lib/progreso/servidor';

// D-22 contra el emulador de Firestore: la transacción de /api/progreso.
const app = initializeApp({ projectId: 'demo-leonidario' }, 'emulador-progreso');
const db = getFirestore(app);

beforeEach(async () => {
  await fetch(
    `http://${process.env['FIRESTORE_EMULATOR_HOST']}/emulator/v1/projects/demo-leonidario/databases/(default)/documents`,
    { method: 'DELETE' },
  );
});

const A = 'dispositivo-aaaaaaaa';
const B = 'dispositivo-bbbbbbbb';
const lote = (disp: string, seq: number, ops: Lote['ops'], epoca = 0): Lote => ({ epoca, disp, seq, ops });
const ahora = Date.UTC(2026, 11, 9, 12);

describe('procesar (D-22)', () => {
  it('sin cuenta en usuarios/{uid} no crea progreso', async () => {
    const r = await procesar(db, 'nadie', { tipo: 'lote', lote: lote(A, 1, [{ id: 'x', estado: 1, base: 0 }]) }, ahora);
    expect(r).toEqual({ status: 403, cuerpo: { error: 'cuenta' } });
    expect((await db.doc('progreso/nadie').get()).exists).toBe(false);
  });

  it('una cuenta borrándose no recibe progreso, exista o no el documento', async () => {
    await db.doc('usuarios/u1').set({ rol: null, borrando: true });
    const r1 = await procesar(db, 'u1', { tipo: 'lote', lote: lote(A, 1, [{ id: 'x', estado: 1, base: 0 }]) }, ahora);
    expect(r1.status).toBe(403);
    await db.doc('usuarios/u2').set({ rol: null });
    await db.doc('progreso/u2').set({ v: 1, epoca: 0, e: {}, disp: {}, borrando: true });
    const r2 = await procesar(db, 'u2', { tipo: 'reinicio', epoca: 0 }, ahora);
    expect(r2).toEqual({ status: 403, cuerpo: { error: 'borrando' } });
  });

  it('aplica un lote y un reintento devuelve lo mismo sin escribir', async () => {
    await db.doc('usuarios/u').set({ rol: null });
    const l = lote(A, 1, [{ id: 'x', estado: 1, base: 0 }]);
    const r1 = await procesar(db, 'u', { tipo: 'lote', lote: l }, ahora);
    expect(r1).toEqual({
      status: 200,
      cuerpo: { resultado: { epoca: 0, seq: 1, ops: [{ id: 'x', r: 'ok', rev: 1 }] } },
    });
    const antes = (await db.doc('progreso/u').get()).updateTime;
    const r2 = await procesar(db, 'u', { tipo: 'lote', lote: l }, ahora + 1000);
    expect(r2).toEqual(r1);
    expect((await db.doc('progreso/u').get()).updateTime?.toMillis()).toBe(antes?.toMillis());
    const v = await leer(db, 'u');
    expect(v.borrando === false && v.vista).toEqual({ epoca: 0, e: { x: 3 } });
  });

  it('dos teléfonos a la vez sobre la misma revisión: uno se aplica y el otro es conflicto', async () => {
    await db.doc('usuarios/u').set({ rol: null });
    await procesar(db, 'u', { tipo: 'lote', lote: lote(A, 1, [{ id: 'x', estado: 1, base: 0 }]) }, ahora);
    const [ra, rb] = await Promise.all([
      procesar(db, 'u', { tipo: 'lote', lote: lote(A, 2, [{ id: 'x', estado: 0, base: 1 }]) }, ahora),
      procesar(
        db,
        'u',
        {
          tipo: 'lote',
          lote: lote(B, 1, [
            { id: 'x', estado: 0, base: 1 },
            { id: 'y', estado: 1, base: 0 },
          ]),
        },
        ahora,
      ),
    ]);
    const tipos = [ra, rb].map((r) =>
      r.status === 200 && 'resultado' in r.cuerpo ? r.cuerpo.resultado.ops[0]?.r : null,
    );
    // Los dos quieren quitar 'x' desde la revisión 1: el primero la quita y el segundo coincide.
    expect(tipos.sort()).toEqual(['igual', 'ok']);
    const v = await leer(db, 'u');
    expect(v.borrando === false && v.vista.e).toEqual({ x: 4, y: 3 });
  });

  it('rechaza una época vieja y un dispositivo retirado', async () => {
    await db.doc('usuarios/u').set({ rol: null });
    await procesar(db, 'u', { tipo: 'lote', lote: lote(A, 1, [{ id: 'x', estado: 1, base: 0 }]) }, ahora);
    expect(await procesar(db, 'u', { tipo: 'reinicio', epoca: 0 }, ahora)).toEqual({
      status: 200,
      cuerpo: { epoca: 1 },
    });
    expect(await procesar(db, 'u', { tipo: 'reinicio', epoca: 0 }, ahora)).toEqual({
      status: 200,
      cuerpo: { epoca: 1 },
    });
    const vieja = await procesar(db, 'u', { tipo: 'lote', lote: lote(A, 2, [{ id: 'y', estado: 1, base: 0 }]) }, ahora);
    expect(vieja).toEqual({ status: 409, cuerpo: { rechazo: 'epoca' } });
    const retirado = await procesar(
      db,
      'u',
      { tipo: 'lote', lote: lote(A, 2, [{ id: 'y', estado: 1, base: 0 }], 1) },
      ahora,
    );
    expect(retirado).toEqual({ status: 409, cuerpo: { rechazo: 'retirado' } });
  });

  it(`frena más de ${MAX_LOTES_POR_MINUTO} lotes por minuto sin leer otro documento`, async () => {
    await db.doc('usuarios/u').set({ rol: null });
    for (let i = 1; i <= MAX_LOTES_POR_MINUTO; i++) {
      const r = await procesar(
        db,
        'u',
        { tipo: 'lote', lote: lote(A, i, [{ id: `p${i}`, estado: 1, base: 0 }]) },
        ahora,
      );
      expect(r.status).toBe(200);
    }
    const extra = lote(A, MAX_LOTES_POR_MINUTO + 1, [{ id: 'q', estado: 1, base: 0 }]);
    expect((await procesar(db, 'u', { tipo: 'lote', lote: extra }, ahora)).status).toBe(429);
    expect((await procesar(db, 'u', { tipo: 'lote', lote: extra }, ahora + 60_000)).status).toBe(200);
  });

  it('una cuenta sin progreso descarga un álbum vacío sin crear nada', async () => {
    const v = await leer(db, 'sin-progreso');
    expect(v).toMatchObject({ borrando: false, vista: { epoca: 0, e: {} } });
    expect((await db.doc('progreso/sin-progreso').get()).exists).toBe(false);
  });

  it('el interruptor de escrituras se respeta, con caché', async () => {
    await db.doc('config/sitio').set({ escrituras: false });
    expect(await escriturasAbiertas(db, ahora)).toBe(false);
    await db.doc('config/sitio').set({ escrituras: true });
    expect(await escriturasAbiertas(db, ahora + 30_000)).toBe(false); // todavía en caché
    expect(await escriturasAbiertas(db, ahora + 61_000)).toBe(true);
  });
});
