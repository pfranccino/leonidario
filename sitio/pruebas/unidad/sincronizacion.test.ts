import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Conflicto } from '../../src/lib/progreso/local';
import {
  aplicarLote,
  aplicarReinicio,
  validarLote,
  vistaPublica,
  type DocProgreso,
} from '../../src/lib/progreso/protocolo';

// La sincronización del navegador contra una red falsa con la misma lógica que /api/progreso: primera subida,
// cortes de red con reintento, época nueva y cuenta que deja de aceptar progreso.
let doc: DocProgreso | null = null;
let red: 'ok' | 'caida' | 'prohibido' = 'ok';
let posts = 0;

function almacenamiento() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

const respuesta = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });

async function fetchFalso(_url: string, init: RequestInit): Promise<Response> {
  if (red === 'caida') throw new TypeError('sin red');
  if (red === 'prohibido') return respuesta({ error: 'cuenta' }, 403);
  if (init.method === 'GET') return respuesta(vistaPublica(doc));
  posts += 1;
  const cuerpo = JSON.parse(String(init.body)) as { reiniciar?: boolean; epoca?: number };
  if (cuerpo.reiniciar) {
    const r = aplicarReinicio(doc, cuerpo.epoca ?? 0);
    if (!r.ok) return respuesta({ rechazo: r.rechazo }, 409);
    doc = r.doc;
    return respuesta({ epoca: r.doc.epoca });
  }
  const lote = validarLote(cuerpo);
  if (!lote) return respuesta({ error: 'formato' }, 400);
  const s = aplicarLote(doc, lote, Date.now());
  if (!s.ok) return respuesta({ rechazo: s.rechazo }, 409);
  if (s.cambio) doc = s.doc;
  return respuesta({ resultado: s.resultado });
}

let ultimo: { pegadas: string[]; pendientes: number; conflictos: Record<string, Conflicto> } | null = null;
let detenida: string | null = null;
let fallando: boolean | null = null;
const enlace = (locales: string[] = []) => ({
  progresoLocal: () => locales,
  alias: () => ({}),
  alCambiar: (e: NonNullable<typeof ultimo>) => {
    ultimo = e;
  },
  alDetener: (m: string) => {
    detenida = m;
  },
  alRed: (f: boolean) => {
    fallando = f;
  },
});
const sesion = { uid: 'uid-1', token: async () => 'token' };

async function cargar() {
  vi.resetModules();
  return import('../../src/visor/sincronizacion');
}
/** Deja correr temporizadores y promesas hasta que la red queda quieta. */
async function esperar(ms: number) {
  await vi.advanceTimersByTimeAsync(ms);
}

beforeEach(() => {
  doc = null;
  red = 'ok';
  posts = 0;
  ultimo = null;
  detenida = null;
  fallando = null;
  vi.useFakeTimers();
  vi.stubGlobal('localStorage', almacenamiento());
  vi.stubGlobal('fetch', fetchFalso);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('sincronización del navegador (D-22)', () => {
  it('al entrar sube el progreso que ya tenía el navegador, una sola vez', async () => {
    const s = await cargar();
    await s.iniciarSincronizacion(sesion, enlace(['a', 'b']));
    expect(ultimo?.pendientes).toBe(2);
    await esperar(5_000);
    expect(doc?.e).toEqual({ a: 3, b: 3 });
    expect(ultimo).toMatchObject({ pendientes: 0, pegadas: ['a', 'b'] });
    expect(localStorage.getItem('leonidario:vinculado')).toBe('uid-1');
    // Otra sesión en el mismo navegador ya no vuelve a subir el progreso anónimo.
    s.detenerSincronizacion();
    await s.iniciarSincronizacion({ uid: 'uid-2', token: sesion.token }, enlace(['c']));
    await esperar(40_000);
    expect(doc?.e).toEqual({ a: 3, b: 3 });
  });

  it('sin red guarda los cambios y los sube cuando vuelve, sin perder ninguno', async () => {
    const s = await cargar();
    await s.iniciarSincronizacion(sesion, enlace());
    red = 'caida';
    await s.registrarCambio('x', 1);
    await s.registrarCambio('y', 1);
    await esperar(5_000);
    expect(ultimo?.pendientes).toBe(2);
    // El ícono de la cuenta no dice "guardado" mientras no hay red.
    expect(fallando).toBe(true);
    await s.registrarCambio('y', 0); // cambia de idea antes de que vuelva la red
    red = 'ok';
    await esperar(120_000);
    expect(fallando).toBe(false);
    // El lote que no alcanzó a salir es fijo: 'y' se pega con él y se despega en el siguiente (revisión 2).
    expect(doc?.e).toEqual({ x: 3, y: 4 });
    expect(ultimo).toMatchObject({ pendientes: 0, pegadas: ['x'] });
  });

  it('respeta 30 segundos entre lotes', async () => {
    const s = await cargar();
    await s.iniciarSincronizacion(sesion, enlace());
    await s.registrarCambio('x', 1);
    await esperar(4_000);
    expect(posts).toBe(1);
    await s.registrarCambio('y', 1);
    await esperar(10_000);
    expect(posts).toBe(1);
    await esperar(20_000);
    expect(posts).toBe(2);
  });

  it('si otro dispositivo reinició el álbum, descarga la época nueva y descarta lo pendiente de la anterior', async () => {
    const s = await cargar();
    await s.iniciarSincronizacion(sesion, enlace());
    await s.registrarCambio('x', 1);
    await esperar(4_000);
    red = 'caida';
    await s.registrarCambio('y', 1);
    const r = aplicarReinicio(doc, 0);
    if (r.ok) doc = r.doc;
    red = 'ok';
    await esperar(120_000);
    expect(doc?.epoca).toBe(1);
    expect(doc?.e).toEqual({});
    expect(ultimo).toMatchObject({ pendientes: 0, pegadas: [] });
  });

  it('borrar el progreso con sesión reinicia el álbum de la cuenta', async () => {
    const s = await cargar();
    await s.iniciarSincronizacion(sesion, enlace(['a']));
    await esperar(4_000);
    expect(await s.reiniciarCuenta()).toBe(true);
    expect(doc?.epoca).toBe(1);
    expect(ultimo?.pegadas).toEqual([]);
  });

  it('una cuenta que no acepta progreso detiene la sincronización', async () => {
    const s = await cargar();
    red = 'prohibido';
    await s.iniciarSincronizacion(sesion, enlace(['a']));
    expect(detenida).toBe('cuenta');
    expect(s.sincronizando()).toBe(false);
  });

  it('lo marcado mientras carga una sesión guardada se sube a la cuenta y no lo tapa la descarga', async () => {
    const s = await cargar();
    s.esperarSesion();
    await s.registrarCambio('nueva', 1);
    await s.iniciarSincronizacion(sesion, enlace());
    expect(ultimo?.pegadas).toEqual(['nueva']);
    await esperar(5_000);
    expect(doc?.e).toEqual({ nueva: 3 });
  });

  it('lo marcado sin sesión se sube al volver a entrar con la misma cuenta, no con otra', async () => {
    const s = await cargar();
    await s.iniciarSincronizacion(sesion, enlace(['a']));
    await esperar(5_000);
    s.detenerSincronizacion(); // cierra sesión y marca 'b' solo en el navegador
    await s.iniciarSincronizacion(sesion, enlace(['a', 'b']));
    await esperar(40_000);
    expect(doc?.e).toEqual({ a: 3, b: 3 });
    expect(ultimo?.pegadas.sort()).toEqual(['a', 'b']);
    // Otra cuenta en el mismo navegador no recibe ese progreso.
    s.detenerSincronizacion();
    const docAntes = doc;
    doc = null;
    await s.iniciarSincronizacion({ uid: 'uid-2', token: sesion.token }, enlace(['a', 'b']));
    await esperar(40_000);
    expect(doc).toBeNull();
    doc = docAntes;
  });
});
