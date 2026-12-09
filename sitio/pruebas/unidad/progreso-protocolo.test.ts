import { describe, expect, it } from 'vitest';
import {
  aplicarDescarga,
  aplicarRespuesta,
  armarLote,
  cambiar,
  descartarConflictos,
  migrar,
  normalizarAlias,
  nuevoRegistro,
  pendientes,
  resolver,
  visibles,
  type RegistroLocal,
} from '../../src/lib/progreso/local';
import {
  aplicarLote,
  aplicarReinicio,
  codificar,
  estadoDe,
  revDe,
  validarLote,
  vistaPublica,
  type DocProgreso,
  type Lote,
  type Rechazo,
  type Resultado,
} from '../../src/lib/progreso/protocolo';

// Un servidor en memoria con la misma lógica que la transacción de /api/progreso.
class Servidor {
  doc: DocProgreso | null = null;
  reloj = 0;
  enviar(lote: Lote): { resultado: Resultado } | { rechazo: Rechazo } {
    const s = aplicarLote(this.doc, lote, ++this.reloj);
    if (!s.ok) return { rechazo: s.rechazo };
    if (s.cambio) this.doc = s.doc;
    return { resultado: s.resultado };
  }
  vista() {
    return vistaPublica(this.doc);
  }
}

let llaves = 0;
const llave = () => `dispositivo-${String(++llaves).padStart(8, '0')}`;

/** Un teléfono: su registro local y su conexión con el servidor. */
class Telefono {
  reg: RegistroLocal;
  constructor(public srv: Servidor) {
    this.reg = nuevoRegistro('uid-1', llave());
  }
  descargar(rechazo?: Rechazo) {
    this.reg = aplicarDescarga(this.reg, this.srv.vista(), { rechazo, llaveNueva: llave });
  }
  marcar(id: string, estado: 0 | 1) {
    this.reg = cambiar(this.reg, id, estado);
  }
  /** Envía; si `perder`, el servidor procesa pero la respuesta no llega. */
  enviar({ perder = false } = {}): Resultado | Rechazo | null {
    const { reg, lote } = armarLote(this.reg);
    this.reg = reg;
    if (!lote) return null;
    const r = this.srv.enviar(lote);
    if ('rechazo' in r) {
      this.descargar(r.rechazo);
      return r.rechazo;
    }
    if (!perder) this.reg = aplicarRespuesta(this.reg, r.resultado);
    return r.resultado;
  }
  estado(id: string) {
    return visibles(this.reg).get(id) ?? 0;
  }
}

const enCuenta = (srv: Servidor, id: string) => estadoDe(srv.doc?.e[id]);

describe('validarLote', () => {
  const bueno = { epoca: 0, disp: 'abcdefghijklmnop', seq: 1, ops: [{ id: 'a-1', estado: 1, base: 0 }] };
  it('acepta un lote bien formado', () => expect(validarLote(bueno)).toEqual(bueno));
  it.each([
    ['ids repetidos', { ...bueno, ops: [bueno.ops[0], bueno.ops[0]] }],
    ['estado inválido', { ...bueno, ops: [{ id: 'a', estado: 2, base: 0 }] }],
    ['base negativa', { ...bueno, ops: [{ id: 'a', estado: 1, base: -1 }] }],
    ['id con caracteres raros', { ...bueno, ops: [{ id: '../x', estado: 1, base: 0 }] }],
    ['llave corta', { ...bueno, disp: 'x' }],
    ['secuencia 0', { ...bueno, seq: 0 }],
    ['sin operaciones', { ...bueno, ops: [] }],
    [
      'demasiadas operaciones',
      { ...bueno, ops: Array.from({ length: 501 }, (_, i) => ({ id: `p${i}`, estado: 1, base: 0 })) },
    ],
  ])('rechaza %s', (_n, x) => expect(validarLote(x)).toBeNull());
});

describe('protocolo: casos acordados en la ronda 03', () => {
  it('conflicto real entre dos teléfonos: la cuenta conserva su estado, se pregunta y la elección se aplica', () => {
    const srv = new Servidor();
    const a = new Telefono(srv);
    const b = new Telefono(srv);
    a.descargar();
    a.marcar('x', 1);
    a.enviar();
    b.descargar(); // los dos saben que 'x' está pegada (revisión 1)
    a.marcar('x', 0);
    a.enviar();
    a.marcar('x', 1);
    a.enviar(); // a la despegó y la volvió a pegar: revisión 3
    b.marcar('x', 0); // b, sin ver eso, la despega sobre la revisión 1
    b.enviar();
    expect(enCuenta(srv, 'x')).toBe(1); // la cuenta conserva su estado
    expect(b.reg.conflictos['x']).toMatchObject({ pedido: 0, servidor: 1, rev: 3 });
    expect(b.estado('x')).toBe(1); // mientras no responde, se ve lo de la cuenta
    b.reg = resolver(b.reg, 'x', 0);
    b.enviar();
    expect(enCuenta(srv, 'x')).toBe(0);
    expect(b.reg.conflictos).toEqual({});
    expect(revDe(srv.doc?.e['x'])).toBe(4);
  });

  it('respuesta perdida, cambio desde otro teléfono y reintento: el reintento no tiene efecto nuevo', () => {
    const srv = new Servidor();
    const a = new Telefono(srv);
    const b = new Telefono(srv);
    a.descargar();
    b.descargar();
    a.marcar('x', 1);
    const primero = a.enviar({ perder: true });
    b.descargar();
    b.marcar('x', 0);
    b.enviar();
    const reintento = a.enviar();
    expect(reintento).toEqual(primero);
    expect(enCuenta(srv, 'x')).toBe(0); // lo de b se mantiene
    expect(revDe(srv.doc?.e['x'])).toBe(2);
  });

  it('un cambio detrás del lote enviado usa la revisión confirmada y pasa otra vez por la comparación', () => {
    const srv = new Servidor();
    const a = new Telefono(srv);
    const b = new Telefono(srv);
    a.descargar();
    b.descargar();
    a.marcar('x', 1);
    const { reg, lote } = armarLote(a.reg);
    a.reg = reg;
    a.marcar('x', 0); // espera detrás del enviado
    const r = srv.enviar(lote as Lote);
    // b cambia el punto antes de que a reciba la respuesta
    b.descargar();
    b.marcar('x', 0);
    b.enviar();
    if ('resultado' in r) a.reg = aplicarRespuesta(a.reg, r.resultado);
    expect(a.reg.pend['x']).toEqual({ estado: 0, base: 1 });
    a.enviar();
    // b ya lo dejó quitado: el estado pedido coincide, se confirma sin conflicto
    expect(a.reg.conflictos).toEqual({});
    expect(enCuenta(srv, 'x')).toBe(0);
  });

  it('una pestaña cerrada con el lote enviado: otra pestaña lo reenvía igual y no se pierde el aviso', () => {
    const srv = new Servidor();
    const a = new Telefono(srv);
    const b = new Telefono(srv);
    a.descargar();
    b.descargar();
    b.marcar('x', 1);
    b.enviar();
    a.marcar('x', 1);
    a.marcar('y', 1);
    a.enviar({ perder: true });
    // Otra pestaña del mismo teléfono lee el mismo registro guardado y reenvía.
    const otra = new Telefono(srv);
    otra.reg = structuredClone(a.reg);
    otra.enviar();
    expect(otra.reg.enviado).toBeNull();
    expect(enCuenta(srv, 'y')).toBe(1);
    expect(revDe(srv.doc?.e['x'])).toBe(1); // 'x' coincidía: confirmado sin subir la revisión
  });

  it('dispositivo retirado que vuelve con pendientes: se rechaza, descarga y pregunta lo distinto', () => {
    const srv = new Servidor();
    const viejo = new Telefono(srv);
    viejo.descargar();
    viejo.marcar('x', 1);
    viejo.enviar();
    const otros = Array.from({ length: 10 }, () => new Telefono(srv));
    for (const t of otros) {
      t.descargar();
      t.marcar(`p-${t.reg.disp}`, 1);
      t.enviar();
    }
    expect(Object.keys(srv.doc?.disp ?? {})).not.toContain(viejo.reg.disp);
    viejo.marcar('x', 0); // quiere quitarla
    viejo.marcar('z', 1); // y pegar otra
    viejo.marcar('w', 1);
    otros[0]?.marcar('w', 1); // 'w' ya la pegó otro: coincide, no se pregunta
    otros[0]?.enviar();
    const llaveAntes = viejo.reg.disp;
    expect(viejo.enviar()).toBe('retirado');
    expect(viejo.reg.disp).not.toBe(llaveAntes);
    expect(Object.keys(viejo.reg.conflictos).sort()).toEqual(['x', 'z']);
    expect(pendientes(viejo.reg)).toBe(0); // nada se aplica en silencio
    viejo.reg = resolver(viejo.reg, 'z', 1);
    viejo.reg = resolver(viejo.reg, 'x', 0);
    viejo.enviar();
    expect(enCuenta(srv, 'z')).toBe(1);
    expect(enCuenta(srv, 'x')).toBe(0);
  });

  it('reinicio: repetirlo no sube dos veces la época, lo viejo se rechaza y el teléfono descarta solo lo antiguo', () => {
    const srv = new Servidor();
    const a = new Telefono(srv);
    const b = new Telefono(srv);
    a.descargar();
    b.descargar();
    a.marcar('x', 1);
    a.enviar();
    b.marcar('y', 1); // pendiente de la época 0, sin enviar
    const r1 = aplicarReinicio(srv.doc, 0);
    if (r1.ok) srv.doc = r1.doc;
    const r2 = aplicarReinicio(srv.doc, 0);
    expect(r2.ok && r2.cambio).toBe(false);
    expect(srv.doc?.epoca).toBe(1);
    expect(b.enviar()).toBe('epoca');
    expect(b.reg.epoca).toBe(1);
    expect(pendientes(b.reg)).toBe(0);
    expect(visibles(b.reg).size).toBe(0);
    b.marcar('w', 1); // un cambio de la época nueva sí se envía
    b.enviar();
    expect(enCuenta(srv, 'w')).toBe(1);
  });

  it('primera subida: solo pegadas donde la cuenta no tiene estado, y nunca sobre un álbum reiniciado', () => {
    const srv = new Servidor();
    const b = new Telefono(srv);
    b.descargar();
    b.marcar('quitada-en-b', 1);
    b.enviar();
    b.marcar('quitada-en-b', 0);
    b.enviar();
    const a = new Telefono(srv);
    a.descargar();
    a.reg = migrar(a.reg, ['nueva', 'quitada-en-b']);
    a.enviar();
    expect(enCuenta(srv, 'nueva')).toBe(1);
    expect(enCuenta(srv, 'quitada-en-b')).toBe(0); // una ausencia no es una retirada, pero una retirada sí cuenta

    const r = aplicarReinicio(srv.doc, srv.doc?.epoca ?? 0);
    if (r.ok) srv.doc = r.doc;
    const c = new Telefono(srv);
    c.descargar();
    c.reg = migrar(c.reg, ['vieja']);
    expect(pendientes(c.reg)).toBe(0);
  });

  it('alias con estados opuestos y revisiones iguales: respuesta perdida, recarga y elección terminan en una sola lámina', () => {
    const srv = new Servidor();
    // La cuenta tiene 'viejo' pegado y 'nuevo' quitado, los dos en la revisión 3. La importación une 'viejo' en 'nuevo'.
    srv.doc = { v: 1, epoca: 0, e: { viejo: codificar(3, 1), nuevo: codificar(3, 0) }, disp: {} };
    const alias = { viejo: 'nuevo' };
    const tel = new Telefono(srv);
    tel.descargar();
    tel.reg = normalizarAlias(tel.reg, alias);
    expect(tel.reg.conflictos['nuevo']).toMatchObject({ pedido: 1, servidor: 0, alias: { id: 'viejo' } });
    expect(pendientes(tel.reg)).toBe(0); // nada se envía hasta que la persona elige
    // Recarga: el registro guardado conserva la pregunta y no la duplica.
    tel.descargar();
    tel.reg = normalizarAlias(tel.reg, alias);
    expect(Object.keys(tel.reg.conflictos)).toEqual(['nuevo']);
    tel.reg = resolver(tel.reg, 'nuevo', 1);
    tel.enviar({ perder: true });
    // Se perdió la respuesta: recarga y reintenta; ninguna opción desaparece ni se pregunta de nuevo.
    tel.descargar();
    tel.reg = normalizarAlias(tel.reg, alias);
    expect(tel.reg.conflictos).toEqual({});
    tel.enviar();
    tel.descargar();
    tel.reg = normalizarAlias(tel.reg, alias);
    expect(enCuenta(srv, 'nuevo')).toBe(1);
    expect(enCuenta(srv, 'viejo')).toBe(0);
    expect(tel.reg.conflictos).toEqual({});
    expect(pendientes(tel.reg)).toBe(0);
  });

  it('cerrar el aviso de un alias conserva la cuenta y no vuelve a preguntar', () => {
    const srv = new Servidor();
    const a = new Telefono(srv);
    a.descargar();
    a.marcar('viejo', 1);
    a.marcar('nuevo', 1);
    a.enviar();
    a.marcar('nuevo', 0);
    a.enviar();
    const tel = new Telefono(srv);
    tel.descargar();
    tel.reg = descartarConflictos(normalizarAlias(tel.reg, { viejo: 'nuevo' }));
    tel.enviar();
    tel.descargar();
    tel.reg = normalizarAlias(tel.reg, { viejo: 'nuevo' });
    expect(tel.reg.conflictos).toEqual({});
    expect([enCuenta(srv, 'viejo'), enCuenta(srv, 'nuevo')]).toEqual([0, 0]);
  });

  it('el estado pedido igual al de la cuenta se confirma sin subir la revisión', () => {
    const srv = new Servidor();
    const a = new Telefono(srv);
    const b = new Telefono(srv);
    a.descargar();
    b.descargar();
    a.marcar('x', 1);
    a.enviar();
    b.marcar('x', 1);
    b.enviar();
    expect(revDe(srv.doc?.e['x'])).toBe(1);
  });

  it('un reintento del primer lote de un dispositivo ya retirado se rechaza en vez de evaluarse otra vez', () => {
    const srv = new Servidor();
    const a = new Telefono(srv);
    a.descargar();
    a.marcar('x', 1);
    a.enviar({ perder: true }); // aplicado, pero la respuesta se pierde
    for (let i = 0; i < 10; i++) {
      const t = new Telefono(srv);
      t.descargar();
      t.marcar(`p${i}`, 1);
      t.enviar();
    }
    expect(srv.doc?.retirados?.[a.reg.disp]).toBe(1);
    expect(a.enviar()).toBe('retirado');
    expect(a.reg.conflictos).toEqual({}); // 'x' ya está pegada en la cuenta: no hay nada que preguntar
    expect(revDe(srv.doc?.e['x'])).toBe(1);
  });

  it('una cuenta borrándose no acepta lotes ni reinicios', () => {
    const doc: DocProgreso = { v: 1, epoca: 0, e: {}, disp: {}, borrando: true };
    expect(
      aplicarLote(doc, { epoca: 0, disp: 'abcdefghijklmnop', seq: 1, ops: [{ id: 'x', estado: 1, base: 0 }] }, 1),
    ).toEqual({
      ok: false,
      rechazo: 'borrando',
    });
    expect(aplicarReinicio(doc, 0)).toEqual({ ok: false, rechazo: 'borrando' });
  });
});

// Secuencias al azar con varios teléfonos, cortes de red, reintentos, descargas, conflictos y reinicios.
function azar(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('protocolo: propiedades con secuencias al azar', () => {
  // Cada tercera semilla usa 12 teléfonos, sin reinicios (que olvidan los dispositivos): pasa el máximo de 10
  // dispositivos y ejercita el retiro.
  it.each(Array.from({ length: 60 }, (_, i) => i + 1))('semilla %i', (semilla) => {
    const r = azar(semilla);
    const elegir = <T>(xs: T[]): T => xs[Math.floor(r() * xs.length)] as T;
    const srv = new Servidor();
    const tels = Array.from({ length: semilla % 3 === 0 ? 12 : 3 }, () => new Telefono(srv));
    let retirados = 0;
    const ids = ['a', 'b', 'c', 'd'];
    // Cuántas operaciones 'ok' aplicó el servidor por punto en la época actual: la revisión debe coincidir.
    let oks = new Map<string, number>();
    let ultimoOk = new Map<string, 0 | 1>();
    const respuestas = new Map<string, Resultado>();
    const registrarResultado = (lote: Lote, res: Resultado) => {
      const clave = `${lote.epoca}|${lote.disp}|${lote.seq}`;
      const previa = respuestas.get(clave);
      if (previa) {
        expect(res).toEqual(previa); // un reintento recibe exactamente lo mismo
        return;
      }
      respuestas.set(clave, res);
      for (const op of res.ops) {
        if (op.r !== 'ok') continue;
        oks.set(op.id, (oks.get(op.id) ?? 0) + 1);
        ultimoOk.set(op.id, lote.ops.find((o) => o.id === op.id)?.estado ?? 0);
      }
    };
    const enviar = (t: Telefono, perder: boolean) => {
      const { reg, lote } = armarLote(t.reg);
      t.reg = reg;
      if (!lote) return;
      const res = srv.enviar(lote);
      if ('rechazo' in res) {
        if (res.rechazo === 'retirado') retirados += 1;
        t.descargar(res.rechazo);
        return;
      }
      registrarResultado(lote, res.resultado);
      if (!perder) t.reg = aplicarRespuesta(t.reg, res.resultado);
    };
    for (const t of tels) t.descargar();

    for (let paso = 0; paso < (tels.length > 10 ? 1500 : 250); paso++) {
      const t = elegir(tels);
      const x = r();
      if (x < 0.45) t.marcar(elegir(ids), r() < 0.5 ? 0 : 1);
      else if (x < 0.75) enviar(t, r() < 0.3);
      else if (x < 0.87) t.descargar();
      else if (x < 0.97) {
        const c = Object.keys(t.reg.conflictos);
        if (c.length) t.reg = r() < 0.3 ? descartarConflictos(t.reg) : resolver(t.reg, elegir(c), r() < 0.5 ? 0 : 1);
      } else if (x < 0.985 && tels.length <= 10) {
        const re = aplicarReinicio(srv.doc, t.reg.epoca);
        if (re.ok && re.cambio) {
          srv.doc = re.doc;
          oks = new Map();
          ultimoOk = new Map();
        }
        t.descargar();
      }
      // Cada revisión es exactamente la cantidad de cambios aplicados, y el estado es el del último.
      for (const id of ids) {
        expect(revDe(srv.doc?.e[id])).toBe(oks.get(id) ?? 0);
        expect(estadoDe(srv.doc?.e[id])).toBe(ultimoOk.get(id) ?? 0);
      }
    }

    // Con la red de vuelta y los avisos cerrados, todos terminan viendo lo mismo que la cuenta.
    for (let vuelta = 0; vuelta < 6; vuelta++) {
      for (const t of tels) {
        t.reg = descartarConflictos(t.reg);
        enviar(t, false);
        enviar(t, false);
        t.descargar();
      }
    }
    if (tels.length > 10) expect(retirados).toBeGreaterThan(0);
    for (const t of tels) {
      expect(pendientes(t.reg)).toBe(0);
      expect(t.reg.conflictos).toEqual({});
      for (const id of ids) expect(t.estado(id)).toBe(estadoDe(srv.doc?.e[id]));
    }
  });
});
