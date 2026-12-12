// Sincronización del progreso con la cuenta (D-22). La lógica está en src/lib/progreso/local.ts; aquí van la red,
// el bloqueo entre pestañas y los momentos de envío.
//
// - Descarga completa al iniciar sesión, al volver al primer plano y al volver la red.
// - Envíos agrupados: el primero a los pocos segundos de un cambio, después cada 30 segundos como mínimo, con
//   espera creciente si falla, y un intento al ocultar la página que no se da por seguro.
// - Todas las pestañas modifican el registro dentro de un bloqueo de Web Locks y lo releen al entrar; la red se
//   espera fuera del bloqueo. El lote enviado es uno solo y lo comparten: otra pestaña lo reenvía idéntico.
import {
  aplicarDescarga,
  aplicarRespuesta,
  armarLote,
  cambiar,
  descartarConflictos,
  leerRegistro,
  migrar,
  normalizarAlias,
  nuevoRegistro,
  pegadas,
  pendientes,
  resolver,
  type Conflicto,
  type RegistroLocal,
} from '../lib/progreso/local';
import type { EstadoLamina, Rechazo, Resultado } from '../lib/progreso/protocolo';

export interface Sesion {
  uid: string;
  token: () => Promise<string>;
}

export interface Enlace {
  /** Ids que hoy tiene el navegador (progreso anónimo), para la primera subida. */
  progresoLocal: () => string[];
  /** Alias de los datos: id viejo → id actual. */
  alias: () => Record<string, string>;
  /** El registro cambió: pegadas visibles, cambios por confirmar y conflictos. */
  alCambiar: (estado: { pegadas: string[]; pendientes: number; conflictos: Record<string, Conflicto> }) => void;
  /** La cuenta no acepta progreso (borrándose o inexistente): se deja de sincronizar. */
  alDetener: (motivo: string) => void;
  /** Cambió la conexión con la cuenta: sin red o con el último envío o descarga fallido. */
  alRed?: (fallando: boolean) => void;
}

const PRIMER_ENVIO = 3_000;
const INTERVALO = 30_000;
const ESPERA_MAXIMA = 5 * 60_000;
const CLAVE = (uid: string) => `leonidario:cuenta:${uid}`;
/**
 * Cuenta a la que se vinculó el progreso anónimo de este navegador (D-22). Se vincula a una sola cuenta: otra cuenta
 * que entre después no recibe ese progreso. La misma cuenta sí recibe, al volver a entrar, lo que se marcó mientras
 * estaba fuera, con la misma regla de la primera subida (solo donde la cuenta no tiene estado).
 */
const VINCULADO = 'leonidario:vinculado';

let sesion: Sesion | null = null;
let enlace: Enlace | null = null;
let temporizador: ReturnType<typeof setTimeout> | undefined;
let ultimoEnvio = 0;
let fallos = 0;
let enVuelo = false;
/**
 * Cambios hechos mientras se espera una sesión que ya existía (el SDK de Firebase todavía carga). Se aplican sobre
 * el estado de la cuenta apenas se descarga; si no, la descarga los taparía.
 */
let enEspera: Map<string, EstadoLamina> | null = null;

const llaveNueva = (): string => {
  const b = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...b))
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
};

let enMemoria: RegistroLocal | null = null;
/** La última escritura en localStorage falló: manda la copia en memoria hasta que vuelva a funcionar. */
let escrituraFallida = false;

function leer(uid: string): RegistroLocal {
  const propia = enMemoria?.uid === uid ? enMemoria : null;
  if (escrituraFallida && propia) return propia;
  let texto: string | null = null;
  try {
    texto = localStorage.getItem(CLAVE(uid));
  } catch {
    /* sin acceso: se trabaja en memoria */
  }
  return leerRegistro(texto, uid) ?? propia ?? nuevoRegistro(uid, llaveNueva());
}

function guardar(r: RegistroLocal): void {
  enMemoria = r;
  try {
    localStorage.setItem(CLAVE(r.uid), JSON.stringify(r));
    escrituraFallida = false;
  } catch {
    escrituraFallida = true; // sin espacio o modo privado: queda en memoria hasta que se pueda
  }
}

/** Lee, modifica y guarda el registro dentro del bloqueo de esta cuenta. Nunca espera la red adentro. */
async function conBloqueo<T>(hacer: (r: RegistroLocal) => { reg: RegistroLocal; valor: T }): Promise<T> {
  const s = sesion;
  if (!s) throw new Error('sin sesión');
  const tarea = (): T => {
    const actual = leer(s.uid);
    const { reg, valor } = hacer(actual);
    if (reg !== actual) guardar(reg);
    else enMemoria = reg;
    return valor;
  };
  if (navigator.locks) return navigator.locks.request(`leonidario-progreso-${s.uid}`, tarea);
  return tarea();
}

/** Sin red, o la última vez que se habló con la cuenta falló: lo marcado espera en este navegador. */
let fallando = false;
function avisarRed(ahora: boolean): void {
  if (ahora === fallando) return;
  fallando = ahora;
  enlace?.alRed?.(fallando);
}

function avisarCambio(r: RegistroLocal): void {
  enlace?.alCambiar({ pegadas: pegadas(r), pendientes: pendientes(r), conflictos: r.conflictos });
}

async function pedir(metodo: 'GET' | 'POST', cuerpo?: unknown, keepalive = false): Promise<Response> {
  const s = sesion;
  if (!s) throw new Error('sin sesión');
  return fetch('/api/progreso', {
    method: metodo,
    keepalive,
    headers: {
      Authorization: `Bearer ${await s.token()}`,
      ...(cuerpo ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {}),
  });
}

function detener(motivo: string): void {
  clearTimeout(temporizador);
  enlace?.alDetener(motivo);
  sesion = null;
}

/** Descarga el estado de la cuenta y lo une con el registro local. */
async function descargar(rechazo?: Rechazo): Promise<boolean> {
  let r: Response;
  try {
    r = await pedir('GET');
  } catch {
    avisarRed(true);
    return false;
  }
  if (r.status === 401 || r.status === 403) {
    detener(r.status === 403 ? 'cuenta' : 'sesion');
    return false;
  }
  if (!r.ok) {
    avisarRed(true);
    return false;
  }
  avisarRed(navigator.onLine === false);
  const cuenta = (await r.json()) as { epoca: number; e: Record<string, number> };
  const uid = sesion?.uid;
  const esperando = enEspera ?? new Map<string, EstadoLamina>();
  enEspera = null;
  const vinculado = leerVinculado();
  const vincular = uid !== undefined && (vinculado === null || vinculado === uid);
  const reg = await conBloqueo((actual) => {
    let nuevo = aplicarDescarga(actual, cuenta, { rechazo, llaveNueva });
    if (vincular) nuevo = migrar(nuevo, enlace?.progresoLocal() ?? []);
    nuevo = normalizarAlias(nuevo, enlace?.alias() ?? {});
    for (const [id, estado] of esperando) nuevo = cambiar(nuevo, id, estado);
    return { reg: nuevo, valor: nuevo };
  });
  if (vincular && uid && vinculado === null) marcarVinculado(uid);
  avisarCambio(reg);
  return true;
}

function leerVinculado(): string | null {
  try {
    return localStorage.getItem(VINCULADO);
  } catch {
    return null;
  }
}
function marcarVinculado(uid: string): void {
  try {
    localStorage.setItem(VINCULADO, uid);
  } catch {
    /* modo privado */
  }
}

async function enviar({ alOcultar = false } = {}): Promise<void> {
  if (!sesion || enVuelo) return;
  enVuelo = true;
  try {
    const lote = await conBloqueo((actual) => {
      const { reg, lote } = armarLote(actual);
      return { reg, valor: lote };
    });
    if (!lote) return;
    ultimoEnvio = Date.now();
    const r = await pedir('POST', lote, alOcultar);
    if (r.status === 401 || r.status === 403) return detener(r.status === 403 ? 'cuenta' : 'sesion');
    if (r.status === 409) {
      const { rechazo } = (await r.json()) as { rechazo: Rechazo };
      await descargar(rechazo);
      fallos = 0;
      return programar(PRIMER_ENVIO);
    }
    if (!r.ok) throw new Error(String(r.status));
    const { resultado } = (await r.json()) as { resultado: Resultado };
    const reg = await conBloqueo((actual) => {
      const nuevo = aplicarRespuesta(actual, resultado);
      return { reg: nuevo, valor: nuevo };
    });
    fallos = 0;
    avisarRed(navigator.onLine === false);
    avisarCambio(reg);
    if (pendientes(reg) > 0) programar(INTERVALO);
  } catch {
    fallos += 1;
    avisarRed(true);
    programar(Math.min(ESPERA_MAXIMA, INTERVALO * 2 ** (fallos - 1)));
  } finally {
    enVuelo = false;
  }
}

function programar(espera: number): void {
  clearTimeout(temporizador);
  const minimo = Math.max(espera, ultimoEnvio + INTERVALO - Date.now());
  temporizador = setTimeout(() => void enviar(), Math.max(0, minimo));
}

/** Se llama al iniciar sesión, o al abrir el sitio con una sesión guardada. */
export async function iniciarSincronizacion(s: Sesion, e: Enlace): Promise<void> {
  sesion = s;
  enlace = e;
  enMemoria = null;
  fallos = 0;
  fallando = false;
  escrituraFallida = false;
  // Lo último que se supo de la cuenta se muestra ya; la primera vez se espera la descarga, para no vaciar la
  // pantalla mientras llega.
  const previo = leer(s.uid);
  if (previo.descargado) avisarCambio(previo);
  if (await descargar()) programar(PRIMER_ENVIO);
}

export function detenerSincronizacion(): void {
  clearTimeout(temporizador);
  sesion = null;
  enMemoria = null;
  enEspera = null;
}

/** Hay una sesión guardada que todavía no termina de cargar: los cambios de mientras se guardan para la cuenta. */
export function esperarSesion(): void {
  if (!sesion) enEspera ??= new Map();
}

export const sincronizando = (): boolean => sesion !== null;

/** La persona pegó o despegó una lámina. */
export async function registrarCambio(id: string, estado: EstadoLamina): Promise<void> {
  if (!sesion) {
    enEspera?.set(id, estado);
    return;
  }
  const reg = await conBloqueo((actual) => {
    const nuevo = cambiar(actual, id, estado);
    return { reg: nuevo, valor: nuevo };
  });
  avisarCambio(reg);
  programar(PRIMER_ENVIO);
}

export async function elegirEnConflicto(id: string, estado: EstadoLamina): Promise<void> {
  if (!sesion) return;
  const reg = await conBloqueo((actual) => {
    const nuevo = resolver(actual, id, estado);
    return { reg: nuevo, valor: nuevo };
  });
  avisarCambio(reg);
  programar(PRIMER_ENVIO);
}

export async function cerrarConflictos(): Promise<void> {
  if (!sesion) return;
  const reg = await conBloqueo((actual) => {
    const nuevo = descartarConflictos(actual);
    return { reg: nuevo, valor: nuevo };
  });
  avisarCambio(reg);
  programar(PRIMER_ENVIO);
}

/** Reinicia el álbum de la cuenta ("reiniciar si la época es E"). Devuelve si quedó hecho. */
export async function reiniciarCuenta(): Promise<boolean> {
  if (!sesion) return false;
  const epoca = (enMemoria ?? leer(sesion.uid)).epoca;
  try {
    const r = await pedir('POST', { reiniciar: true, epoca });
    if (r.status === 409) return descargar('epoca');
    if (!r.ok) return false;
    return descargar();
  } catch {
    return false;
  }
}

export function instalarSincronizacion(): void {
  document.addEventListener('visibilitychange', () => {
    if (!sesion) return;
    if (document.visibilityState === 'hidden') void enviar({ alOcultar: true });
    else void descargar().then((ok) => ok && programar(PRIMER_ENVIO));
  });
  addEventListener('online', () => {
    if (sesion) void descargar().then((ok) => ok && programar(0));
  });
  addEventListener('offline', () => {
    if (sesion) avisarRed(true);
  });
  // Otra pestaña cambió el registro: se muestra lo mismo aquí.
  addEventListener('storage', (ev) => {
    if (!sesion || ev.key !== CLAVE(sesion.uid)) return;
    const r = leerRegistro(ev.newValue, sesion.uid);
    if (r) {
      enMemoria = r;
      avisarCambio(r);
    }
  });
}

/** Después de borrar la cuenta: se olvida su registro local y este navegador puede vincularse a otra cuenta. */
export function olvidarCuenta(uid: string): void {
  detenerSincronizacion();
  try {
    localStorage.removeItem(CLAVE(uid));
    if (localStorage.getItem(VINCULADO) === uid) localStorage.removeItem(VINCULADO);
  } catch {
    /* modo privado */
  }
}
