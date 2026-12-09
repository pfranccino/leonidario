// Protocolo del progreso en la cuenta (D-22), lado del navegador. Puro: recibe y devuelve el registro local, que
// se guarda entero en una sola escritura (estado, pendientes, lote enviado y conflictos juntos), así que cerrar la
// pestaña nunca deja una respuesta aplicada a medias. La red y el bloqueo entre pestañas están en
// src/visor/sincronizacion.ts.
import {
  codificar,
  estadoDe,
  MAX_OPERACIONES,
  revDe,
  type EstadoLamina,
  type Lote,
  type Rechazo,
  type Resultado,
} from './protocolo';

export interface Conflicto {
  /** Lo que quería este dispositivo. */
  pedido: EstadoLamina;
  /** Lo que tiene la cuenta, y su revisión: la elección se envía sobre esa revisión. */
  servidor: EstadoLamina;
  rev: number;
  /** Si el conflicto viene de unir un id viejo (alias, D-18) con el actual: el viejo y su revisión. */
  alias?: { id: string; rev: number };
}

export interface RegistroLocal {
  v: 1;
  uid: string;
  epoca: number;
  disp: string;
  /** Secuencia del último lote armado. */
  seq: number;
  /** Último estado conocido de la cuenta. */
  servidor: Record<string, number>;
  /** Un solo cambio sin enviar por punto: el estado final deseado y la revisión que se conocía. */
  pend: Record<string, { estado: EstadoLamina; base: number }>;
  /** Lote enviado sin respuesta. Contenido y secuencia fijos hasta confirmarlo. */
  enviado: Lote | null;
  /** Cambios hechos sobre un punto que va en el lote enviado: esperan su confirmación. */
  espera: Record<string, EstadoLamina>;
  conflictos: Record<string, Conflicto>;
  /** Ya se descargó el estado de la cuenta al menos una vez en esta época. */
  descargado: boolean;
}

export function nuevoRegistro(uid: string, disp: string): RegistroLocal {
  return {
    v: 1,
    uid,
    epoca: 0,
    disp,
    seq: 0,
    servidor: {},
    pend: {},
    enviado: null,
    espera: {},
    conflictos: {},
    descargado: false,
  };
}

const clonar = (r: RegistroLocal): RegistroLocal => structuredClone(r);

/** Lo que ve la persona: la cuenta, con los cambios propios encima. En un conflicto se ve el estado de la cuenta. */
export function visibles(r: RegistroLocal): Map<string, EstadoLamina> {
  const v = new Map<string, EstadoLamina>();
  for (const [id, n] of Object.entries(r.servidor)) v.set(id, estadoDe(n));
  for (const op of r.enviado?.ops ?? []) v.set(op.id, op.estado);
  for (const [id, e] of Object.entries(r.espera)) v.set(id, e);
  for (const [id, p] of Object.entries(r.pend)) v.set(id, p.estado);
  return v;
}

export const pegadas = (r: RegistroLocal): string[] => [...visibles(r)].filter(([, e]) => e === 1).map(([id]) => id);

/** Cambios que todavía no confirma el servidor. */
export const pendientes = (r: RegistroLocal): number =>
  new Set([...Object.keys(r.pend), ...Object.keys(r.espera), ...(r.enviado?.ops.map((o) => o.id) ?? [])]).size;

function ponerPendiente(r: RegistroLocal, id: string, estado: EstadoLamina, base: number): void {
  const previo = r.pend[id];
  const baseFinal = previo ? previo.base : base;
  // Volver al estado de la cuenta sobre la misma revisión no es un cambio.
  if (estado === estadoDe(r.servidor[id]) && baseFinal === revDe(r.servidor[id])) delete r.pend[id];
  else r.pend[id] = { estado, base: baseFinal };
}

/** La persona pegó o despegó una lámina. Si había un conflicto en ese punto, su acción lo resuelve. */
export function cambiar(reg: RegistroLocal, id: string, estado: EstadoLamina): RegistroLocal {
  const r = clonar(reg);
  const conflicto = r.conflictos[id];
  if (conflicto) return resolver(r, id, estado);
  const enviada = r.enviado?.ops.find((o) => o.id === id);
  if (enviada) {
    if (estado === enviada.estado) delete r.espera[id];
    else r.espera[id] = estado;
    return r;
  }
  ponerPendiente(r, id, estado, revDe(r.servidor[id]));
  return r;
}

/** Respuesta de la persona a un conflicto: se envía como un cambio normal sobre la revisión de la cuenta. */
export function resolver(reg: RegistroLocal, id: string, estado: EstadoLamina): RegistroLocal {
  const r = clonar(reg);
  const c = r.conflictos[id];
  if (!c) return r;
  delete r.conflictos[id];
  delete r.pend[id];
  if (estado !== c.servidor) r.pend[id] = { estado, base: c.rev };
  if (c.alias) r.pend[c.alias.id] = { estado: 0, base: c.alias.rev };
  return r;
}

/** Cerrar el aviso sin responder: queda lo que tiene la cuenta. Un alias se limpia para no volver a preguntar. */
export function descartarConflictos(reg: RegistroLocal): RegistroLocal {
  const r = clonar(reg);
  for (const c of Object.values(r.conflictos)) if (c.alias) r.pend[c.alias.id] = { estado: 0, base: c.alias.rev };
  r.conflictos = {};
  return r;
}

/** El lote a enviar: el que ya estaba enviado (un reintento va idéntico) o uno nuevo con los pendientes. */
export function armarLote(reg: RegistroLocal): { reg: RegistroLocal; lote: Lote | null } {
  if (reg.enviado) return { reg, lote: reg.enviado };
  const ids = Object.keys(reg.pend);
  if (ids.length === 0 || !reg.descargado) return { reg, lote: null };
  const r = clonar(reg);
  const tomar = ids.slice(0, MAX_OPERACIONES);
  r.seq += 1;
  r.enviado = {
    epoca: r.epoca,
    disp: r.disp,
    seq: r.seq,
    ops: tomar.map((id) => ({ id, estado: r.pend[id]?.estado ?? 0, base: r.pend[id]?.base ?? 0 })),
  };
  for (const id of tomar) delete r.pend[id];
  return { reg: r, lote: r.enviado };
}

/**
 * Respuesta del servidor al lote enviado. Un cambio que esperaba detrás toma como base la revisión que confirmó
 * su propia operación, y pasa otra vez por la comparación del servidor.
 */
export function aplicarRespuesta(reg: RegistroLocal, res: Resultado): RegistroLocal {
  if (!reg.enviado || reg.enviado.seq !== res.seq || reg.enviado.epoca !== res.epoca) return reg;
  const r = clonar(reg);
  const enviado = r.enviado;
  if (!enviado) return r;
  for (const op of res.ops) {
    const mia = enviado.ops.find((o) => o.id === op.id);
    if (!mia) continue;
    const despues = r.espera[op.id];
    delete r.espera[op.id];
    if (op.r === 'conflicto') {
      r.servidor[op.id] = codificar(op.rev, op.estado);
      const pedido = despues ?? mia.estado;
      if (pedido !== op.estado) r.conflictos[op.id] = { pedido, servidor: op.estado, rev: op.rev };
    } else {
      r.servidor[op.id] = codificar(op.rev, mia.estado);
      if (despues !== undefined && despues !== mia.estado) r.pend[op.id] = { estado: despues, base: op.rev };
    }
  }
  // Lo que quedó en espera sin resultado vuelve a pendiente con la revisión conocida.
  for (const [id, e] of Object.entries(r.espera)) ponerPendiente(r, id, e, revDe(r.servidor[id]));
  r.espera = {};
  r.enviado = null;
  return r;
}

/**
 * Estado descargado de la cuenta (GET /api/progreso).
 * - Época nueva (otro dispositivo reinició el álbum): se descarta todo lo pendiente de la época anterior.
 * - Dispositivo retirado o secuencia rota: los cambios no confirmados que difieren de la cuenta se preguntan.
 * En los dos casos el dispositivo se registra de nuevo con otra llave.
 */
export function aplicarDescarga(
  reg: RegistroLocal,
  cuenta: { epoca: number; e: Record<string, number> },
  opciones: { rechazo?: Rechazo | undefined; llaveNueva: () => string },
): RegistroLocal {
  const r = clonar(reg);
  if (cuenta.epoca !== r.epoca) {
    return {
      ...nuevoRegistro(r.uid, opciones.llaveNueva()),
      epoca: cuenta.epoca,
      servidor: { ...cuenta.e },
      descargado: true,
    };
  }
  r.servidor = { ...cuenta.e };
  r.descargado = true;
  if (opciones.rechazo === 'retirado' || opciones.rechazo === 'secuencia') {
    const deseos = new Map<string, EstadoLamina>();
    for (const op of r.enviado?.ops ?? []) deseos.set(op.id, op.estado);
    for (const [id, e] of Object.entries(r.espera)) deseos.set(id, e);
    for (const [id, p] of Object.entries(r.pend)) deseos.set(id, p.estado);
    for (const [id, pedido] of deseos) {
      const n = r.servidor[id];
      if (pedido !== estadoDe(n)) r.conflictos[id] = { pedido, servidor: estadoDe(n), rev: revDe(n) };
    }
    r.pend = {};
    r.espera = {};
    r.enviado = null;
    r.disp = opciones.llaveNueva();
    r.seq = 0;
  }
  // Un conflicto que la cuenta ya resolvió (otro dispositivo eligió lo mismo) deja de preguntarse.
  for (const [id, c] of Object.entries(r.conflictos)) {
    const n = r.servidor[id];
    if (c.alias) continue;
    if (estadoDe(n) === c.pedido) delete r.conflictos[id];
    else r.conflictos[id] = { ...c, servidor: estadoDe(n), rev: revDe(n) };
  }
  return r;
}

/**
 * Primera subida del progreso que ya estaba en el navegador. Solo aporta pegadas donde la cuenta no tiene
 * estado: una ausencia no es una retirada. No repuebla un álbum que se reinició (época mayor que 0).
 */
export function migrar(reg: RegistroLocal, ids: Iterable<string>): RegistroLocal {
  if (reg.epoca > 0 || !reg.descargado) return reg;
  const r = clonar(reg);
  for (const id of ids) {
    if (r.servidor[id] !== undefined || r.pend[id] || r.conflictos[id]) continue;
    r.pend[id] = { estado: 1, base: 0 };
  }
  return r;
}

/**
 * Ids viejos (alias de D-18) que la cuenta tiene pegados. Se pasan al id actual con cambios normales, en el mismo
 * lote que limpia el viejo, así una respuesta perdida no hace desaparecer ninguna opción. Si el actual fue
 * quitado a propósito, se pregunta.
 */
export function normalizarAlias(reg: RegistroLocal, alias: Record<string, string>): RegistroLocal {
  const r = clonar(reg);
  const ver = visibles(r);
  for (const [viejo, n] of Object.entries(r.servidor)) {
    const actual = Object.hasOwn(alias, viejo) ? alias[viejo] : undefined;
    if (!actual || actual === viejo || estadoDe(n) !== 1) continue;
    if (r.pend[viejo] || r.enviado?.ops.some((o) => o.id === viejo) || r.conflictos[actual]) continue;
    const limpiar = { estado: 0 as const, base: revDe(n) };
    const nActual = r.servidor[actual];
    if (ver.get(actual) === 1) {
      r.pend[viejo] = limpiar;
    } else if (revDe(nActual) === 0 && !r.pend[actual]) {
      r.pend[actual] = { estado: 1, base: 0 };
      r.pend[viejo] = limpiar;
    } else {
      r.conflictos[actual] = {
        pedido: 1,
        servidor: estadoDe(nActual),
        rev: revDe(nActual),
        alias: { id: viejo, rev: revDe(n) },
      };
    }
  }
  return r;
}

/** Lee el registro guardado. Uno ilegible o de otra cuenta no se usa. */
export function leerRegistro(texto: string | null, uid: string): RegistroLocal | null {
  if (!texto) return null;
  try {
    const r = JSON.parse(texto) as RegistroLocal;
    if (r?.v !== 1 || r.uid !== uid || typeof r.disp !== 'string' || typeof r.servidor !== 'object') return null;
    return r;
  } catch {
    return null;
  }
}
