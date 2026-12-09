// Progreso en Firestore (D-22): una transacción por lote sobre progreso/{uid}. La función de la transacción no tiene
// efectos externos, porque Firestore puede repetirla; la respuesta sale del resultado que finalmente se confirma.
import type { Firestore } from 'firebase-admin/firestore';
import {
  aplicarLote,
  aplicarReinicio,
  vistaPublica,
  type DocProgreso,
  type Lote,
  type Rechazo,
  type Resultado,
} from './protocolo';

/** Lotes por minuto y cuenta. El intervalo normal del navegador es de 30 segundos: esto solo frena el abuso. */
export const MAX_LOTES_POR_MINUTO = 20;

type DocGuardado = DocProgreso & { ritmo?: { minuto: number; n: number } };

export type Respuesta =
  | { status: 200; cuerpo: { resultado: Resultado } | { epoca: number } }
  | { status: 409; cuerpo: { rechazo: Rechazo } }
  | { status: 403; cuerpo: { error: 'cuenta' | 'borrando' } }
  | { status: 429; cuerpo: { error: 'frecuencia' } };

function leerDoc(datos: unknown): DocGuardado | null {
  if (typeof datos !== 'object' || datos === null) return null;
  const d = datos as Partial<DocGuardado>;
  if (d.v !== 1 || typeof d.epoca !== 'number' || typeof d.e !== 'object' || typeof d.disp !== 'object') return null;
  return d as DocGuardado;
}

/**
 * Barrera del borrado (D-22): con el progreso marcado `borrando` nada escribe. Sin progreso previo, la cuenta
 * tiene que existir en usuarios/{uid} y no estar borrándose; esa lectura extra ocurre una vez por cuenta.
 */
export async function procesar(
  db: Firestore,
  uid: string,
  entrada: { tipo: 'lote'; lote: Lote } | { tipo: 'reinicio'; epoca: number },
  ahora: number,
): Promise<Respuesta> {
  const ref = db.collection('progreso').doc(uid);
  return db.runTransaction(async (tx): Promise<Respuesta> => {
    const snap = await tx.get(ref);
    let doc: DocGuardado | null = null;
    if (snap.exists) {
      doc = leerDoc(snap.data());
      if (!doc) throw new Error(`progreso/${uid} con formato desconocido`);
      if (doc.borrando) return { status: 403, cuerpo: { error: 'borrando' } };
    } else {
      const usuario = await tx.get(db.collection('usuarios').doc(uid));
      if (!usuario.exists) return { status: 403, cuerpo: { error: 'cuenta' } };
      if (usuario.data()?.['borrando']) return { status: 403, cuerpo: { error: 'borrando' } };
    }

    const minuto = Math.floor(ahora / 60_000);
    const ritmo = doc?.ritmo?.minuto === minuto ? doc.ritmo : { minuto, n: 0 };

    if (entrada.tipo === 'reinicio') {
      const s = aplicarReinicio(doc, entrada.epoca);
      if (!s.ok) return { status: 409, cuerpo: { rechazo: s.rechazo } };
      if (s.cambio) tx.set(ref, s.doc);
      return { status: 200, cuerpo: { epoca: s.doc.epoca } };
    }

    const s = aplicarLote(doc, entrada.lote, ahora);
    if (!s.ok) return { status: 409, cuerpo: { rechazo: s.rechazo } };
    if (!s.cambio) return { status: 200, cuerpo: { resultado: s.resultado } }; // reintento: misma respuesta, sin escribir
    if (ritmo.n >= MAX_LOTES_POR_MINUTO) return { status: 429, cuerpo: { error: 'frecuencia' } };
    tx.set(ref, { ...s.doc, ritmo: { minuto, n: ritmo.n + 1 } });
    return { status: 200, cuerpo: { resultado: s.resultado } };
  });
}

/** Estado para descargar. `version` cambia con cada escritura: sirve de ETag para responder 304. */
export async function leer(
  db: Firestore,
  uid: string,
): Promise<{ borrando: true } | { borrando: false; vista: ReturnType<typeof vistaPublica>; version: string }> {
  const snap = await db.collection('progreso').doc(uid).get();
  const doc = snap.exists ? leerDoc(snap.data()) : null;
  if (doc?.borrando) return { borrando: true };
  return { borrando: false, vista: vistaPublica(doc), version: snap.updateTime?.toMillis().toString(36) ?? 'vacio' };
}

/** Interruptor de escrituras de D-11 (config/sitio, campo `escrituras: false`), con caché de hasta 60 segundos. */
let interruptor: { abierto: boolean; hasta: number } | null = null;
export async function escriturasAbiertas(db: Firestore, ahora: number): Promise<boolean> {
  if (interruptor && interruptor.hasta > ahora) return interruptor.abierto;
  const snap = await db.collection('config').doc('sitio').get();
  const abierto = snap.data()?.['escrituras'] !== false;
  interruptor = { abierto, hasta: ahora + 60_000 };
  return abierto;
}
