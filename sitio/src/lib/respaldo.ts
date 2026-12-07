// Formato del respaldo de Firestore (D-20). Firestore guarda tipos que JSON no tiene; cada uno se escribe
// como un objeto con una sola clave que empieza con "$" y se reconstruye igual al restaurar. Un mapa del
// usuario cuya única clave empiece con "$" se envuelve en "$mapa" para no confundirse con esos tipos.
import { DocumentReference, Firestore, GeoPoint, Timestamp } from 'firebase-admin/firestore';

export type ValorJson = null | boolean | number | string | ValorJson[] | { [clave: string]: ValorJson };

export function serializar(valor: unknown): ValorJson {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === 'boolean' || typeof valor === 'string') return valor;
  if (typeof valor === 'number') {
    if (Number.isFinite(valor)) return valor;
    return { $numero: String(valor) }; // NaN, Infinity y -Infinity
  }
  if (valor instanceof Timestamp) return { $fecha: { s: valor.seconds, ns: valor.nanoseconds } };
  if (valor instanceof GeoPoint) return { $geo: [valor.latitude, valor.longitude] };
  if (valor instanceof DocumentReference) return { $ref: valor.path };
  if (valor instanceof Uint8Array) return { $bytes: Buffer.from(valor).toString('base64') };
  if (Array.isArray(valor)) return valor.map(serializar);
  if (typeof valor === 'object') {
    const salida: Record<string, ValorJson> = {};
    for (const [k, v] of Object.entries(valor)) salida[k] = serializar(v);
    const claves = Object.keys(salida);
    return claves.length === 1 && claves[0]?.startsWith('$') ? { $mapa: salida } : salida;
  }
  throw new Error(`Tipo que el respaldo no sabe guardar: ${typeof valor}`);
}

export function deserializar(valor: ValorJson, db: Firestore): unknown {
  if (valor === null || typeof valor !== 'object') return valor;
  if (Array.isArray(valor)) return valor.map((v) => deserializar(v, db));
  const entradas = Object.entries(valor);
  const [primera] = entradas;
  if (entradas.length === 1 && primera) {
    const [clave, v] = primera;
    switch (clave) {
      case '$numero':
        return Number(v);
      case '$fecha': {
        const { s, ns } = v as { s: number; ns: number };
        return new Timestamp(s, ns);
      }
      case '$geo': {
        const [lat, lng] = v as [number, number];
        return new GeoPoint(lat, lng);
      }
      case '$ref':
        return db.doc(v as string);
      case '$bytes':
        return Buffer.from(v as string, 'base64');
      case '$mapa':
        return Object.fromEntries(
          Object.entries(v as Record<string, ValorJson>).map(([k, x]) => [k, deserializar(x, db)]),
        );
    }
  }
  return Object.fromEntries(Object.entries(valor).map(([k, x]) => [k, deserializar(x, db)]));
}

export type DocumentoRespaldado = { ruta: string; datos: ValorJson };
export type Respaldo = { formato: 1; proyecto: string; creado: string; documentos: DocumentoRespaldado[] };

// Recorre todas las colecciones, también las subcolecciones, incluso bajo documentos que no existen.
export async function exportar(db: Firestore, proyecto: string): Promise<Respaldo> {
  const documentos: DocumentoRespaldado[] = [];
  async function recorrer(colecciones: FirebaseFirestore.CollectionReference[]) {
    for (const c of colecciones) {
      for (const ref of await c.listDocuments()) {
        const snap = await ref.get();
        if (snap.exists) documentos.push({ ruta: ref.path, datos: serializar(snap.data()) });
        await recorrer(await ref.listCollections());
      }
    }
  }
  await recorrer(await db.listCollections());
  documentos.sort((a, b) => a.ruta.localeCompare(b.ruta));
  return { formato: 1, proyecto, creado: new Date().toISOString(), documentos };
}

export async function contarDocumentos(db: Firestore): Promise<number> {
  let total = 0;
  async function recorrer(colecciones: FirebaseFirestore.CollectionReference[]) {
    for (const c of colecciones) {
      for (const ref of await c.listDocuments()) {
        if ((await ref.get()).exists) total++;
        await recorrer(await ref.listCollections());
      }
    }
  }
  await recorrer(await db.listCollections());
  return total;
}

// Escribe en lotes de 400 (el límite de Firestore es 500 operaciones por lote).
export async function restaurar(db: Firestore, respaldo: Respaldo): Promise<number> {
  if (respaldo.formato !== 1) throw new Error(`Formato de respaldo desconocido: ${String(respaldo.formato)}`);
  for (let i = 0; i < respaldo.documentos.length; i += 400) {
    const lote = db.batch();
    for (const d of respaldo.documentos.slice(i, i + 400)) {
      lote.set(db.doc(d.ruta), deserializar(d.datos, db) as FirebaseFirestore.DocumentData);
    }
    await lote.commit();
  }
  return respaldo.documentos.length;
}
