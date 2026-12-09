// Protocolo del progreso en la cuenta (D-22), lado del servidor. Puro: sin red, sin Firestore y sin reloj propio,
// para probarlo con secuencias al azar (pruebas/unidad/progreso-protocolo.test.ts). La ruta /api/progreso lo
// ejecuta dentro de una transacción; Firestore puede repetir esa función, así que no tiene efectos externos.
//
// Cada lámina guarda un entero: revisión * 2 + estado (1 pegada, 0 quitada). Una lámina sin entrada está quitada
// en la revisión 0. Los relojes de los dispositivos no deciden nada: decide la revisión.

export type EstadoLamina = 0 | 1;

export const MAX_DISPOSITIVOS = 10;
/** Llaves retiradas que se recuerdan por época, para rechazar sus reintentos en vez de tomarlos como nuevas. */
export const MAX_RETIRADOS = 50;
export const MAX_OPERACIONES = 500;
const ID_LAMINA = /^[A-Za-z0-9._-]{1,80}$/;
const LLAVE_DISPOSITIVO = /^[A-Za-z0-9_-]{16,40}$/;

export interface Operacion {
  id: string;
  estado: EstadoLamina;
  /** Revisión del punto que conocía el dispositivo al hacer el cambio. */
  base: number;
}

export interface Lote {
  epoca: number;
  /** Llave al azar del dispositivo, creada por el navegador. */
  disp: string;
  /** 1 en el primer lote del dispositivo, y +1 en cada lote siguiente. */
  seq: number;
  ops: Operacion[];
}

export type ResultadoOperacion =
  | { id: string; r: 'ok' | 'igual'; rev: number }
  /** El punto cambió en otro dispositivo: el servidor conserva su estado y la persona decide. */
  | { id: string; r: 'conflicto'; rev: number; estado: EstadoLamina };

export interface Resultado {
  epoca: number;
  seq: number;
  ops: ResultadoOperacion[];
}

export interface Dispositivo {
  seq: number;
  /** Resultado del último lote procesado: un reintento recibe exactamente esta respuesta. */
  res: Resultado;
  /** Milisegundos de la última sincronización, para retirar al que lleva más tiempo sin aparecer. */
  visto: number;
}

export interface DocProgreso {
  v: 1;
  epoca: number;
  e: Record<string, number>;
  disp: Record<string, Dispositivo>;
  /**
   * Llaves retiradas en esta época, con su última secuencia. Un reintento de una llave retirada se rechaza: si se
   * tomara como dispositivo nuevo, su primer lote se evaluaría otra vez y podría recibir otra respuesta.
   */
  retirados?: Record<string, number>;
  /** Barrera del borrado de cuenta: con ella, ninguna transacción de progreso escribe. */
  borrando?: true;
}

export type Rechazo =
  | 'formato'
  | 'borrando'
  /** El dispositivo trabaja con una época anterior al último reinicio: debe descargar el estado. */
  | 'epoca'
  /** El servidor no conoce al dispositivo y el lote no es el primero: fue retirado. Debe descargar el estado. */
  | 'retirado'
  /** Secuencia ya superada o con hueco. */
  | 'secuencia';

export type Salida =
  { ok: true; doc: DocProgreso; resultado: Resultado; cambio: boolean } | { ok: false; rechazo: Rechazo };

export const docVacio = (): DocProgreso => ({ v: 1, epoca: 0, e: {}, disp: {} });

export const revDe = (n: number | undefined): number => (n ?? 0) >> 1;
export const estadoDe = (n: number | undefined): EstadoLamina => ((n ?? 0) & 1) as EstadoLamina;
export const codificar = (rev: number, estado: EstadoLamina): number => rev * 2 + estado;

const entero = (x: unknown, min = 0): x is number => Number.isSafeInteger(x) && (x as number) >= min;

/** Valida lo que llega del navegador. Devuelve el lote limpio o null. */
export function validarLote(x: unknown): Lote | null {
  if (typeof x !== 'object' || x === null) return null;
  const { epoca, disp, seq, ops } = x as Record<string, unknown>;
  if (!entero(epoca) || !entero(seq, 1) || typeof disp !== 'string' || !LLAVE_DISPOSITIVO.test(disp)) return null;
  if (!Array.isArray(ops) || ops.length === 0 || ops.length > MAX_OPERACIONES) return null;
  const vistos = new Set<string>();
  const limpias: Operacion[] = [];
  for (const o of ops) {
    if (typeof o !== 'object' || o === null) return null;
    const { id, estado, base } = o as Record<string, unknown>;
    if (typeof id !== 'string' || !ID_LAMINA.test(id) || vistos.has(id)) return null;
    if ((estado !== 0 && estado !== 1) || !entero(base)) return null;
    vistos.add(id);
    limpias.push({ id, estado, base });
  }
  return { epoca, disp, seq, ops: limpias };
}

function copiar(doc: DocProgreso): DocProgreso {
  return { ...doc, e: { ...doc.e }, disp: { ...doc.disp }, retirados: { ...doc.retirados } };
}

/** Retira dispositivos de más, empezando por el que lleva más tiempo sin sincronizar, y recuerda sus llaves. */
function podar(doc: DocProgreso, conservar: string): void {
  const { disp } = doc;
  const llaves = Object.keys(disp);
  if (llaves.length <= MAX_DISPOSITIVOS) return;
  const viejos = llaves.filter((k) => k !== conservar).sort((a, b) => (disp[a]?.visto ?? 0) - (disp[b]?.visto ?? 0));
  const retirados = (doc.retirados ??= {});
  for (const k of viejos.slice(0, llaves.length - MAX_DISPOSITIVOS)) {
    retirados[k] = disp[k]?.seq ?? 0;
    delete disp[k];
  }
  // Se recuerdan las últimas: las más antiguas se olvidan primero (orden de inserción).
  const sobran = Object.keys(retirados).length - MAX_RETIRADOS;
  for (const k of Object.keys(retirados).slice(0, Math.max(0, sobran))) delete retirados[k];
}

/**
 * Aplica un lote. `cambio` dice si hay que escribir el documento: un reintento de un lote ya procesado no escribe.
 * Una operación cuyo estado ya coincide con el del servidor se confirma sin subir la revisión.
 */
export function aplicarLote(actual: DocProgreso | null, lote: Lote, ahora: number): Salida {
  const doc = actual ?? docVacio();
  if (doc.borrando) return { ok: false, rechazo: 'borrando' };
  if (lote.epoca !== doc.epoca) return { ok: false, rechazo: 'epoca' };
  const previo = doc.disp[lote.disp];
  if (previo) {
    if (lote.seq === previo.seq) return { ok: true, doc, resultado: previo.res, cambio: false };
    if (lote.seq !== previo.seq + 1) return { ok: false, rechazo: 'secuencia' };
  } else if (lote.seq !== 1 || doc.retirados?.[lote.disp] !== undefined) {
    return { ok: false, rechazo: 'retirado' };
  }

  const nuevo = copiar(doc);
  const ops: ResultadoOperacion[] = lote.ops.map((op) => {
    const n = nuevo.e[op.id];
    const rev = revDe(n);
    const estado = estadoDe(n);
    if (op.estado === estado) return { id: op.id, r: 'igual', rev };
    if (op.base === rev) {
      nuevo.e[op.id] = codificar(rev + 1, op.estado);
      return { id: op.id, r: 'ok', rev: rev + 1 };
    }
    return { id: op.id, r: 'conflicto', rev, estado };
  });
  const resultado: Resultado = { epoca: nuevo.epoca, seq: lote.seq, ops };
  nuevo.disp[lote.disp] = { seq: lote.seq, res: resultado, visto: ahora };
  podar(nuevo, lote.disp);
  return { ok: true, doc: nuevo, resultado, cambio: true };
}

/**
 * "Reiniciar si la época es E": vacía el álbum y sube la época una sola vez. Repetirlo con una época ya superada
 * no hace nada. Los dispositivos se olvidan: lo pendiente de la época anterior no se aplica.
 */
export function aplicarReinicio(
  actual: DocProgreso | null,
  epoca: number,
): { ok: true; doc: DocProgreso; cambio: boolean } | { ok: false; rechazo: Rechazo } {
  const doc = actual ?? docVacio();
  if (doc.borrando) return { ok: false, rechazo: 'borrando' };
  if (epoca < doc.epoca) return { ok: true, doc, cambio: false };
  if (epoca > doc.epoca) return { ok: false, rechazo: 'epoca' };
  return { ok: true, doc: { v: 1, epoca: doc.epoca + 1, e: {}, disp: {}, retirados: {} }, cambio: true };
}

/** Lo que descarga el navegador: la época y los estados. Nunca los datos de otros dispositivos. */
export const vistaPublica = (doc: DocProgreso | null): { epoca: number; e: Record<string, number> } => ({
  epoca: doc?.epoca ?? 0,
  e: doc?.e ?? {},
});
