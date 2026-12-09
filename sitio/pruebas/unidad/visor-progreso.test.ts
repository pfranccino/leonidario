import { describe, expect, it } from 'vitest';
import { CLAVE_PROGRESO, ProgresoLocal, type Catalogo } from '../../src/visor/progreso';

// Un almacenamiento en memoria que puede negarse a leer o a escribir, como un navegador en modo privado o lleno.
function almacen(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial));
  const control = { leer: true, escribir: true };
  const storage = {
    getItem(k: string) {
      if (!control.leer) throw new DOMException('denegado', 'SecurityError');
      return datos.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      if (!control.escribir) throw new DOMException('lleno', 'QuotaExceededError');
      datos.set(k, v);
    },
  };
  return { datos, control, storage };
}

const existentes = new Set(['a', 'b', 'c', 'nuevo']);
const catalogo: Catalogo = { existe: (id) => existentes.has(id), resolver: (id) => (id === 'viejo' ? 'nuevo' : id) };
const fecha = () => new Date('2026-12-09T12:00:00.000Z');

describe('ProgresoLocal', () => {
  it('lee el formato del prototipo, resuelve alias y conserva los ids que hoy no existen', () => {
    const a = almacen({ [CLAVE_PROGRESO]: JSON.stringify(['a', 'viejo', 'retirado']) });
    const p = new ProgresoLocal(() => a.storage, fecha);
    const encontrados = p.cargar(catalogo);
    expect([...encontrados]).toEqual(['a', 'nuevo']);
    expect(p.sinPunto).toEqual(['retirado']);
    encontrados.add('b');
    p.guardar(encontrados);
    // Los ids sin punto se guardan primero, igual que en el prototipo.
    expect(JSON.parse(a.datos.get(CLAVE_PROGRESO) ?? '')).toEqual(['retirado', 'a', 'nuevo', 'b']);
  });

  it('sin progreso guardado empieza vacío', () => {
    const p = new ProgresoLocal(() => almacen().storage, fecha);
    expect(p.cargar(catalogo).size).toBe(0);
    expect(p.modo).toBe('normal');
  });

  it('copia un progreso ilegible con otra clave antes de empezar de cero', () => {
    const a = almacen({ [CLAVE_PROGRESO]: '{roto' });
    const p = new ProgresoLocal(() => a.storage, fecha);
    expect(p.cargar(catalogo).size).toBe(0);
    expect(p.respaldo).toBe(true);
    expect(a.datos.get(`${CLAVE_PROGRESO}:respaldo-2026-12-09T12:00:00.000Z`)).toBe('{roto');
  });

  it('trata como ilegible un JSON válido con otra forma', () => {
    const a = almacen({ [CLAVE_PROGRESO]: JSON.stringify({ ids: ['a'] }) });
    const p = new ProgresoLocal(() => a.storage, fecha);
    p.cargar(catalogo);
    expect(p.respaldo).toBe(true);
  });

  it('si no puede leer ni copiar, protege lo guardado y no escribe encima', () => {
    const a = almacen({ [CLAVE_PROGRESO]: '{roto' });
    a.control.escribir = false;
    const p = new ProgresoLocal(() => a.storage, fecha);
    p.cargar(catalogo);
    expect(p.modo).toBe('protegido');
    a.control.escribir = true;
    p.guardar(new Set(['a']));
    expect(p.pendiente).toBe(true);
    expect(a.datos.get(CLAVE_PROGRESO)).toBe('{roto');
  });

  it('sin acceso no escribe, y al reintentar une lo guardado con lo marcado', () => {
    const a = almacen({ [CLAVE_PROGRESO]: JSON.stringify(['a']) });
    a.control.leer = false;
    const p = new ProgresoLocal(() => a.storage, fecha);
    const encontrados = p.cargar(catalogo);
    expect(p.modo).toBe('sin-acceso');
    encontrados.add('b');
    p.guardar(encontrados);
    expect(a.datos.get(CLAVE_PROGRESO)).toBe(JSON.stringify(['a']));
    expect(p.reintentar(encontrados, catalogo, () => {})).toBe('sigue-sin-acceso');
    a.control.leer = true;
    const unidos: string[] = [];
    expect(p.reintentar(encontrados, catalogo, (ids) => unidos.push(...ids))).toBe('guardado');
    expect(unidos).toEqual(['a']);
    expect(JSON.parse(a.datos.get(CLAVE_PROGRESO) ?? '')).toEqual(['b', 'a']);
    expect(p.pendiente).toBe(false);
  });

  it('marca el fallo de escritura y lo limpia cuando vuelve a guardar', () => {
    const a = almacen();
    const p = new ProgresoLocal(() => a.storage, fecha);
    const encontrados = p.cargar(catalogo);
    encontrados.add('a');
    a.control.escribir = false;
    p.guardar(encontrados);
    expect([p.fallo, p.pendiente]).toEqual([true, true]);
    expect(p.reintentar(encontrados, catalogo, () => {})).toBe('fallo');
    a.control.escribir = true;
    expect(p.reintentar(encontrados, catalogo, () => {})).toBe('guardado');
    expect([p.fallo, p.pendiente]).toEqual([false, false]);
  });

  it('empezar de cero en modo protegido reemplaza lo ilegible', () => {
    const a = almacen({ [CLAVE_PROGRESO]: '{roto' });
    a.control.escribir = false;
    const p = new ProgresoLocal(() => a.storage, fecha);
    p.cargar(catalogo);
    a.control.escribir = true;
    p.empezarDeCero(new Set(['c']));
    expect(p.modo).toBe('normal');
    expect(a.datos.get(CLAVE_PROGRESO)).toBe(JSON.stringify(['c']));
  });
});
