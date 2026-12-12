import { describe, expect, it } from 'vitest';
import { estadoMarca } from '../../src/visor/marca-cuenta';

const base = { pendientes: 0, detenida: null, sinConexion: false, conflictos: 0 };

describe('marca del guardado en la cuenta', () => {
  it('sin sesión no se muestra', () => {
    expect(estadoMarca({ conSesion: false, cuenta: base })).toBeNull();
  });
  it('sin cambios por confirmar: todo guardado', () => {
    expect(estadoMarca({ conSesion: true, cuenta: base })).toEqual({ marca: 'guardado', texto: 'todo guardado' });
  });
  it('con cambios por confirmar: guardando, y cuántos', () => {
    expect(estadoMarca({ conSesion: true, cuenta: { ...base, pendientes: 1 } })).toEqual({
      marca: 'pendiente',
      texto: 'guardando, 1 cambio espera',
    });
    expect(estadoMarca({ conSesion: true, cuenta: { ...base, pendientes: 3 } })?.texto).toBe(
      'guardando, 3 cambios esperan',
    );
  });
  it('sin conexión nunca dice guardado, aunque no haya cambios', () => {
    expect(estadoMarca({ conSesion: true, cuenta: { ...base, sinConexion: true } })).toEqual({
      marca: 'problema',
      texto: 'sin conexión',
    });
    expect(estadoMarca({ conSesion: true, cuenta: { ...base, sinConexion: true, pendientes: 2 } })?.texto).toBe(
      'sin conexión, 2 cambios esperan en este navegador',
    );
  });
  it('los conflictos y una cuenta detenida tienen prioridad', () => {
    expect(estadoMarca({ conSesion: true, cuenta: { ...base, conflictos: 2, pendientes: 1 } })?.texto).toBe(
      '2 láminas cambiaron en otro dispositivo',
    );
    expect(
      estadoMarca({ conSesion: true, cuenta: { ...base, detenida: 'x', conflictos: 1, sinConexion: true } }),
    ).toEqual({ marca: 'problema', texto: 'no se está guardando en tu cuenta' });
  });
});
