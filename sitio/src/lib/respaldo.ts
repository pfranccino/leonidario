// Formato del respaldo de Firestore (D-20). Firestore guarda tipos que JSON no tiene; cada uno se escribe
// como un objeto con una sola clave que empieza con "$" y se reconstruye igual al restaurar. Un mapa del
// usuario cuya única clave empiece con "$" se envuelve en "$mapa" para no confundirse con esos tipos.
//
// La instancia de Firestore que exporta tiene que tener useBigInt: sin eso, un entero mayor que
// Number.MAX_SAFE_INTEGER pierde precisión al leerse, antes de llegar aquí (revisión Codex 06).
import { DocumentReference, FieldValue, Firestore, GeoPoint, Timestamp } from 'firebase-admin/firestore';

export type ValorJson = null | boolean | number | string | ValorJson[] | { [clave: string]: ValorJson };

// firebase-admin no exporta la clase de los vectores; se obtiene de un vector vacío.
const VectorValue = FieldValue.vector([]).constructor as new (...args: never[]) => { toArray(): number[] };

const esMapaSimple = (v: object) => {
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
};

export function serializar(valor: unknown): ValorJson {
  if (valor === null) return null;
  if (typeof valor === 'boolean' || typeof valor === 'string') return valor;
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : { $numero: String(valor) };
  if (typeof valor === 'bigint') return { $entero: valor.toString() };
  if (valor instanceof Timestamp) return { $fecha: { s: valor.seconds, ns: valor.nanoseconds } };
  if (valor instanceof GeoPoint) return { $geo: [valor.latitude, valor.longitude] };
  if (valor instanceof DocumentReference) return { $ref: valor.path };
  if (valor instanceof VectorValue) return { $vector: valor.toArray() };
  if (valor instanceof Uint8Array) return { $bytes: Buffer.from(valor).toString('base64') };
  if (Array.isArray(valor)) return valor.map(serializar);
  if (typeof valor === 'object' && esMapaSimple(valor)) {
    const salida: Record<string, ValorJson> = {};
    for (const [k, v] of Object.entries(valor)) salida[k] = serializar(v);
    const claves = Object.keys(salida);
    return claves.length === 1 && claves[0]?.startsWith('$') ? { $mapa: salida } : salida;
  }
  const nombre = typeof valor === 'object' ? (valor.constructor?.name ?? 'objeto') : typeof valor;
  throw new Error(`Tipo que el respaldo no sabe guardar: ${nombre}`);
}

function numeros(v: ValorJson, cantidad?: number): v is number[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'number') && (cantidad === undefined || v.length === cantidad);
}

// Reconstruye el valor y falla con un mensaje claro si una etiqueta trae algo que no corresponde.
export function deserializar(valor: ValorJson, db: Firestore): unknown {
  if (valor === null || typeof valor !== 'object') return valor;
  if (Array.isArray(valor)) return valor.map((v) => deserializar(v, db));
  const entradas = Object.entries(valor);
  const [primera] = entradas;
  if (entradas.length === 1 && primera && primera[0].startsWith('$')) {
    const [clave, v] = primera;
    switch (clave) {
      case '$numero':
        if (v !== 'NaN' && v !== 'Infinity' && v !== '-Infinity') throw new Error(`$numero inválido: ${String(v)}`);
        return Number(v);
      case '$entero':
        if (typeof v !== 'string' || !/^-?\d+$/.test(v)) throw new Error(`$entero inválido: ${String(v)}`);
        return BigInt(v);
      case '$fecha': {
        const f = v as { s?: unknown; ns?: unknown };
        if (typeof f?.s !== 'number' || typeof f?.ns !== 'number') throw new Error('$fecha inválida');
        return new Timestamp(f.s, f.ns);
      }
      case '$geo':
        if (!numeros(v, 2)) throw new Error('$geo inválido');
        return new GeoPoint(v[0] as number, v[1] as number);
      case '$ref':
        if (typeof v !== 'string') throw new Error('$ref inválida');
        return db.doc(v);
      case '$vector':
        if (!numeros(v)) throw new Error('$vector inválido');
        return FieldValue.vector(v);
      case '$bytes':
        if (typeof v !== 'string') throw new Error('$bytes inválido');
        return Buffer.from(v, 'base64');
      case '$mapa':
        if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error('$mapa inválido');
        return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deserializar(x, db)]));
      default:
        throw new Error(`Etiqueta desconocida en el respaldo: ${clave}`);
    }
  }
  return Object.fromEntries(entradas.map(([k, x]) => [k, deserializar(x, db)]));
}

export type DocumentoRespaldado = { ruta: string; datos: ValorJson };
export type Respaldo = { formato: 1; proyecto: string; creado: string; documentos: DocumentoRespaldado[] };

// Recorre todas las colecciones, también las subcolecciones, incluso bajo documentos que no existen.
async function recorrer(db: Firestore, visitar: (snap: FirebaseFirestore.DocumentSnapshot) => void) {
  async function bajar(colecciones: FirebaseFirestore.CollectionReference[]) {
    for (const c of colecciones) {
      for (const ref of await c.listDocuments()) {
        const snap = await ref.get();
        if (snap.exists) visitar(snap);
        await bajar(await ref.listCollections());
      }
    }
  }
  await bajar(await db.listCollections());
}

export async function exportar(db: Firestore, proyecto: string): Promise<Respaldo> {
  const documentos: DocumentoRespaldado[] = [];
  await recorrer(db, (snap) => documentos.push({ ruta: snap.ref.path, datos: serializar(snap.data()) }));
  documentos.sort((a, b) => a.ruta.localeCompare(b.ruta));
  return { formato: 1, proyecto, creado: new Date().toISOString(), documentos };
}

export async function contarDocumentos(db: Firestore): Promise<number> {
  let total = 0;
  await recorrer(db, () => total++);
  return total;
}

// Lee la base tal como la entrega el SDK, sin pasar por el formato del respaldo, para que el ensayo
// compare con un criterio independiente del serializador.
export async function leerCrudo(db: Firestore): Promise<Map<string, FirebaseFirestore.DocumentData>> {
  const docs = new Map<string, FirebaseFirestore.DocumentData>();
  await recorrer(db, (snap) => docs.set(snap.ref.path, snap.data() ?? {}));
  return docs;
}

// Igualdad profunda con la semántica de cada tipo de Firestore. Devuelve la primera diferencia o null.
export function diferencia(a: unknown, b: unknown, ruta = ''): string | null {
  if (typeof a === 'number' && typeof b === 'number') {
    return Object.is(a, b) || a === b ? null : `${ruta}: ${a} ≠ ${b}`;
  }
  if (typeof a !== typeof b) return `${ruta}: tipos distintos (${typeof a} y ${typeof b})`;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return a === b ? null : `${ruta}: ${String(a)} ≠ ${String(b)}`;
  }
  const clase = (x: object) => Object.getPrototypeOf(x)?.constructor;
  if (clase(a) !== clase(b) && !(a instanceof Uint8Array && b instanceof Uint8Array)) {
    return `${ruta}: clases distintas (${clase(a)?.name} y ${clase(b)?.name})`;
  }
  if (a instanceof Uint8Array && b instanceof Uint8Array)
    return Buffer.from(a).equals(Buffer.from(b)) ? null : `${ruta}: bytes distintos`;
  if ('isEqual' in a && typeof a.isEqual === 'function') return a.isEqual(b) ? null : `${ruta}: valores distintos`;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return `${ruta}: largos distintos`;
    for (let i = 0; i < a.length; i++) {
      const d = diferencia(a[i], b[i], `${ruta}[${i}]`);
      if (d) return d;
    }
    return null;
  }
  const ka = Object.keys(a).sort();
  const kb = Object.keys(b).sort();
  if (ka.join('\0') !== kb.join('\0')) return `${ruta}: campos distintos (${ka.join(',')} y ${kb.join(',')})`;
  for (const k of ka) {
    const d = diferencia((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${ruta}.${k}`);
    if (d) return d;
  }
  return null;
}

// Revisa el archivo completo antes de escribir nada: estructura, rutas, duplicados y cada valor.
// Devuelve los documentos ya reconstruidos, listos para escribir.
export function validar(db: Firestore, respaldo: unknown): { ruta: string; datos: FirebaseFirestore.DocumentData }[] {
  const r = respaldo as Partial<Respaldo> | null;
  if (typeof r !== 'object' || r === null) throw new Error('El respaldo no es un objeto');
  if (r.formato !== 1) throw new Error(`Formato de respaldo desconocido: ${String(r.formato)}`);
  if (typeof r.proyecto !== 'string' || typeof r.creado !== 'string')
    throw new Error('Al respaldo le falta proyecto o fecha');
  if (!Array.isArray(r.documentos)) throw new Error('Al respaldo le faltan los documentos');
  const vistas = new Set<string>();
  return r.documentos.map((d, i) => {
    if (typeof d?.ruta !== 'string') throw new Error(`Documento ${i}: sin ruta`);
    if (vistas.has(d.ruta)) throw new Error(`Documento ${i}: ruta repetida ${d.ruta}`);
    vistas.add(d.ruta);
    try {
      db.doc(d.ruta); // falla si la ruta no es de un documento
      const datos = deserializar(d.datos, db);
      if (typeof datos !== 'object' || datos === null || Array.isArray(datos))
        throw new Error('los datos no son un mapa');
      return { ruta: d.ruta, datos: datos as FirebaseFirestore.DocumentData };
    } catch (e) {
      throw new Error(`Documento ${i} (${d.ruta}): ${(e as Error).message}`, { cause: e });
    }
  });
}

// Firestore admite hasta 500 escrituras y 10 MiB por petición. Se corta antes: 400 documentos u 8 MiB
// estimados (el JSON del respaldo pesa más que la codificación de Firestore, así que el margen sobra).
export const MAX_DOCS_POR_LOTE = 400;
export const MAX_BYTES_POR_LOTE = 8 * 1024 * 1024;

export function partirEnLotes<T>(docs: T[], peso: (d: T) => number): T[][] {
  const lotes: T[][] = [];
  let actual: T[] = [];
  let bytes = 0;
  for (const d of docs) {
    const p = peso(d);
    if (actual.length > 0 && (actual.length >= MAX_DOCS_POR_LOTE || bytes + p > MAX_BYTES_POR_LOTE)) {
      lotes.push(actual);
      actual = [];
      bytes = 0;
    }
    actual.push(d);
    bytes += p;
  }
  if (actual.length > 0) lotes.push(actual);
  return lotes;
}

// Valida todo y después escribe por lotes. Si un lote falla, el error dice cuántos documentos ya
// quedaron escritos: una restauración de varios lotes no es atómica.
export async function restaurar(db: Firestore, respaldo: Respaldo): Promise<number> {
  const listos = validar(db, respaldo);
  const pesos = new Map(respaldo.documentos.map((d) => [d.ruta, d.ruta.length + JSON.stringify(d.datos).length]));
  let escritos = 0;
  for (const lote of partirEnLotes(listos, (d) => pesos.get(d.ruta) ?? 0)) {
    const batch = db.batch();
    for (const d of lote) batch.set(db.doc(d.ruta), d.datos);
    try {
      await batch.commit();
    } catch (e) {
      throw new Error(
        `La restauración falló después de escribir ${escritos} de ${listos.length} documentos: ${(e as Error).message}`,
        {
          cause: e,
        },
      );
    }
    escritos += lote.length;
  }
  return escritos;
}

// Cuentas borradas (D-16, D-22): sus documentos personales no vuelven aunque el respaldo sea anterior al borrado.
// Una cuenta borrada ya no existe en Firebase Auth, que no se restaura desde estos respaldos.
const PERSONALES = /^(usuarios|progreso)\/([^/]+)(\/|$)/;

/** Uids de cuentas cuyos documentos personales aparecen en el respaldo. */
export const uidsEnRespaldo = (respaldo: Respaldo): string[] => [
  ...new Set(respaldo.documentos.flatMap((d) => PERSONALES.exec(d.ruta)?.[2] ?? [])),
];

/** Quita del respaldo los documentos personales de las cuentas que ya no existen. */
export function sinCuentasBorradas(respaldo: Respaldo, existentes: ReadonlySet<string>): Respaldo {
  return {
    ...respaldo,
    documentos: respaldo.documentos.filter((d) => {
      const uid = PERSONALES.exec(d.ruta)?.[2];
      return uid === undefined || existentes.has(uid);
    }),
  };
}
