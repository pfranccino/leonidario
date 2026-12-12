// Inicio de sesión con Google (D-14). La cuenta se crea al entrar (POST /api/sesion) y desde ahí el progreso se
// guarda también en ella (D-22, progreso-cuenta.ts).
//
// Términos (codex-09, P2): "Continuar con Google" se activa solo después de marcar la casilla, porque al elegir la
// cuenta Firebase ya guarda el correo. La versión aceptada viaja en el primer POST /api/sesion. Una cuenta sin la
// versión vigente (creada antes de la casilla) ve la casilla en su diálogo, pero la sincronización sigue: pausarla
// sin perder cambios es un requisito antes de la primera versión nueva de los términos (codex-09-respuesta, #5 a #7).
//
// Rendimiento: el SDK de Firebase (firebase-cliente.ts) no se baja al abrir el mapa. Se pide al abrir el diálogo
// de la cuenta, o en un momento libre si este navegador ya tenía una sesión (marca en localStorage).
import { TERMINOS_VERSION } from '../lib/legal';
import { avisar } from './avisos';
import type * as Cliente from './firebase-cliente';
import { icono } from './iconos';
import { estadoMarca } from './marca-cuenta';
import { alEntrar, alSalir, instalarProgresoCuenta, type EstadoCuenta } from './progreso-cuenta';
import { esperarSesion, olvidarCuenta } from './sincronizacion';
import { $, esc, guardarPreferencia, leerPreferencia } from './util';

const MARCA_SESION = 'leonidario:sesion';

const boton = $<HTMLButtonElement>('#boton-cuenta');
const dialogo = $<HTMLDialogElement>('#cuenta');
const cuerpo = $('#cuenta-cuerpo');

let cliente: typeof Cliente | null = null;
let cargando: Promise<typeof Cliente> | null = null;
let usuario: Cliente.User | null = null;
let ocupado = false;
let error = '';
let cuenta: EstadoCuenta = { pendientes: 0, detenida: null, sinConexion: false, conflictos: 0 };
/** La casilla de los términos está marcada. */
let acepta = false;
/** Versión que se acaba de aceptar en el diálogo y que viaja en el próximo registro. */
let aceptarAlEntrar: string | null = null;
/** La cuenta no tiene la versión vigente: el diálogo le pide aceptarla. */
let faltanTerminos = false;

function cargarCliente(): Promise<typeof Cliente> {
  cargando ??= import('./firebase-cliente').then((m) => {
    cliente = m;
    m.observar((u) => {
      const antes = usuario?.uid;
      usuario = u;
      if (u) guardarPreferencia(MARCA_SESION, '1');
      else borrarMarca();
      if (u && u.uid !== antes) void conectar(u);
      if (!u) {
        faltanTerminos = false;
        alSalir();
      }
      pintar();
    });
    return m;
  });
  cargando.catch(() => {
    cargando = null; // sin red: se puede volver a intentar
  });
  return cargando;
}

function borrarMarca(): void {
  try {
    localStorage.removeItem(MARCA_SESION);
  } catch {
    /* modo privado */
  }
}

type Registro = 'vigentes' | 'faltan' | 'version-vieja' | 'error';

/**
 * Avisa al servidor: crea la cuenta la primera vez y guarda la aceptación si viene. `version-vieja`: esta pestaña
 * tiene una versión de los términos que ya no es la vigente, y el servidor no la acepta en nombre de la nueva.
 */
async function registrar(u: Cliente.User, terminos: string | null): Promise<Registro> {
  try {
    const r = await fetch('/api/sesion', {
      method: 'POST',
      headers: { Authorization: `Bearer ${await u.getIdToken()}`, 'Content-Type': 'application/json' },
      body: terminos ? JSON.stringify({ terminos }) : '',
    });
    if (r.status === 400) return 'version-vieja';
    if (!r.ok) return 'error';
    const d = (await r.json()) as { terminosVigentes?: unknown };
    return d.terminosVigentes === true ? 'vigentes' : 'faltan';
  } catch {
    return 'error';
  }
}

const RECARGAR =
  'Los términos de uso cambiaron mientras tenías la página abierta. Recárgala para ver la versión nueva.';

/** Después de entrar (o al abrir el sitio con sesión): registra y, con los términos al día, sincroniza. */
async function conectar(u: Cliente.User): Promise<void> {
  const terminos = aceptarAlEntrar;
  aceptarAlEntrar = null;
  const registro = await registrar(u, terminos);
  if (usuario?.uid !== u.uid) return; // cerró sesión mientras tanto
  if (registro === 'faltan' || registro === 'version-vieja') {
    faltanTerminos = true;
    if (registro === 'version-vieja') error = RECARGAR;
    pintar();
    if (!dialogo.open)
      avisar('Para seguir usando tu cuenta tienes que aceptar los términos de uso.', {
        accion: { texto: 'Revisar', hacer: () => boton.click() },
      });
  }
  if (registro === 'error') {
    error =
      'Entraste con Google, pero no pudimos registrar tu cuenta. Se vuelve a intentar la próxima vez que abras el sitio.';
    pintar();
  }
  // Sin respuesta del servidor se intenta igual: /api/progreso decide si la cuenta puede guardar.
  void alEntrar({ uid: u.uid, token: () => u.getIdToken() });
}

/** Con sesión iniciada y sin la versión vigente: guarda la aceptación. */
async function aceptarTerminos(): Promise<void> {
  if (!usuario || !acepta || ocupado) return;
  ocupado = true;
  error = '';
  pintar();
  const registro = await registrar(usuario, TERMINOS_VERSION);
  ocupado = false;
  if (registro === 'vigentes') {
    faltanTerminos = false;
    avisar('Listo, aceptaste los términos de uso.');
  } else if (registro === 'version-vieja') error = RECARGAR;
  else error = 'No pudimos guardar tu aceptación. Revisa tu conexión y vuelve a intentar.';
  pintar();
}

function mensajeDeError(codigo: string): string {
  if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request') return '';
  if (codigo === 'auth/popup-blocked')
    return 'Tu navegador bloqueó la ventana de Google. Permite las ventanas emergentes para este sitio y vuelve a intentar.';
  if (codigo === 'auth/network-request-failed') return 'No pudimos conectar con Google. Revisa tu conexión.';
  if (codigo === 'auth/unauthorized-domain') return 'Esta dirección no está autorizada para iniciar sesión.';
  return 'No pudimos iniciar sesión. Vuelve a intentar.';
}

async function entrar(): Promise<void> {
  if (!cliente || ocupado || !acepta) return;
  ocupado = true;
  error = '';
  aceptarAlEntrar = TERMINOS_VERSION;
  pintar();
  try {
    await cliente.entrarConGoogle();
    avisar('Listo, entraste a tu cuenta.');
  } catch (e) {
    aceptarAlEntrar = null;
    error = mensajeDeError(cliente.codigoDeError(e));
  } finally {
    ocupado = false;
    pintar();
  }
}

async function salir(): Promise<void> {
  if (!cliente || ocupado) return;
  ocupado = true;
  pintar();
  try {
    await cliente.salir();
    dialogo.close();
    avisar('Cerraste sesión. Tu progreso sigue en este navegador.');
  } catch {
    error = 'No pudimos cerrar la sesión. Vuelve a intentar.';
  } finally {
    ocupado = false;
    pintar();
  }
}

// Borrar la cuenta pide un segundo toque: no se puede deshacer.
let confirmarBorrado: ReturnType<typeof setTimeout> | null = null;

async function borrarCuenta(): Promise<void> {
  if (!cliente || !usuario || ocupado) return;
  if (!confirmarBorrado) {
    confirmarBorrado = setTimeout(() => {
      confirmarBorrado = null;
      pintar();
    }, 5000);
    pintar();
    return;
  }
  clearTimeout(confirmarBorrado);
  confirmarBorrado = null;
  ocupado = true;
  error = '';
  pintar();
  const u = usuario;
  try {
    const r = await fetch('/api/cuenta', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${await u.getIdToken()}` },
    });
    if (!r.ok) throw new Error(String(r.status));
    olvidarCuenta(u.uid);
    await cliente.salir().catch(() => {});
    dialogo.close();
    avisar('Tu cuenta y su progreso se borraron. Lo marcado sigue en este navegador.', {
      accion: { texto: 'Entendido', hacer: () => {} },
    });
  } catch {
    error = 'No pudimos borrar tu cuenta. Revisa tu conexión y vuelve a intentar.';
  } finally {
    ocupado = false;
    pintar();
  }
}

/** Casilla de los términos. Los enlaces abren en otra pestaña para no perder el mapa ni lo marcado. */
const casilla = (): string =>
  `<label class="cuenta-acepta"><input type="checkbox" data-acepta${acepta ? ' checked' : ''}>
    <span>Acepto los <a href="/terminos" target="_blank" rel="noopener">términos de uso</a> y autorizo el uso de mis datos según la <a href="/privacidad" target="_blank" rel="noopener">política de privacidad</a>.</span></label>`;

function notaProgreso(): string {
  if (cuenta.detenida) return `<p class="cuenta-error" role="status">${esc(cuenta.detenida)}</p>`;
  if (cuenta.pendientes === 0) return '<p>Tu progreso está guardado en tu cuenta.</p>';
  const n = cuenta.pendientes;
  return `<p>${n === 1 ? 'Falta 1 cambio' : `Faltan ${n} cambios`} por guardar en tu cuenta. Se suben solos cuando hay conexión.</p>`;
}

const marca = document.createElement('span');
marca.className = 'cuenta-marca';
marca.setAttribute('aria-hidden', 'true');

function pintarMarca(): void {
  const e = estadoMarca({ conSesion: usuario !== null && !faltanTerminos, cuenta });
  if (!marca.isConnected) boton.append(marca);
  marca.hidden = e === null;
  marca.dataset['estado'] = e?.marca ?? '';
  const nombre = usuario ? `Tu cuenta: ${e?.texto ?? 'sesión iniciada'}` : 'Entrar con tu cuenta';
  if (boton.getAttribute('aria-label') !== nombre) boton.setAttribute('aria-label', nombre);
  boton.title = e ? `Tu cuenta: ${e.texto}` : '';
}

function pintar(): void {
  // El ícono se cambia solo cuando cambia la sesión: redibujarlo durante el toque dejaría al manejador que abre
  // el diálogo (acerca.ts) con un elemento que ya no está en la página.
  const conSesion = usuario ? 'si' : 'no';
  if (boton.dataset['sesion'] !== conSesion) {
    boton.dataset['sesion'] = conSesion;
    boton.innerHTML = icono(usuario ? 'user-circle-check' : 'user-circle');
  }
  pintarMarca();
  const aviso = error ? `<p class="cuenta-error" role="alert">${esc(error)}</p>` : '';
  if (usuario && faltanTerminos) {
    const quien = usuario.email ? `Entraste como <strong>${esc(usuario.email)}</strong>.` : 'Entraste con Google.';
    cuerpo.innerHTML = `<p>${quien}</p>
      <p>Para seguir usando tu cuenta tienes que aceptar los términos de uso y autorizar el uso de tus datos.</p>${casilla()}${aviso}
      <button class="boton boton-principal" type="button" data-cuenta="aceptar"${acepta && !ocupado ? '' : ' disabled aria-disabled="true"'}>Aceptar</button>
      <button class="boton-texto" type="button" data-cuenta="salir"${ocupado ? ' disabled' : ''}>Cerrar sesión</button>`;
    return;
  }
  if (usuario) {
    const quien = usuario.email ? `Entraste como <strong>${esc(usuario.email)}</strong>.` : 'Entraste con Google.';
    cuerpo.innerHTML = `<p>${quien}</p>${notaProgreso()}${aviso}
      <button class="boton boton-secundario" type="button" data-cuenta="salir"${ocupado ? ' disabled' : ''}>Cerrar sesión</button>
      <button class="boton-texto cuenta-borrar" type="button" data-cuenta="borrar"${ocupado ? ' disabled' : ''}>${
        confirmarBorrado ? 'Toca otra vez para borrar tu cuenta y su progreso' : 'Borrar mi cuenta'
      }</button>
      <p class="cuenta-legal">Borrar la cuenta elimina tu correo, tu progreso guardado y tus datos de Google en Leonidario. No se puede deshacer. <a href="/privacidad">Política de privacidad</a>.</p>`;
    return;
  }
  const listo = cliente !== null && !ocupado && acepta;
  const texto = !cliente ? 'Preparando…' : ocupado ? 'Esperando a Google…' : 'Continuar con Google';
  cuerpo.innerHTML = `<p>Sin cuenta, tu progreso vive solo en este navegador: se pierde si borras sus datos o cambias de teléfono. Entra con Google y se guarda también en tu cuenta.</p>
    <p>No mostramos tu nombre, tu correo ni tu foto a nadie.</p>${aviso}
    ${casilla()}
    <button class="boton boton-principal" type="button" data-cuenta="entrar"${listo ? '' : ' disabled aria-disabled="true"'}>${texto}</button>`;
}

export function instalarCuenta(): void {
  instalarProgresoCuenta((e) => {
    cuenta = { ...e };
    pintar();
  });
  pintar();
  boton.addEventListener('click', () => {
    error = '';
    pintar();
    cargarCliente()
      .then(pintar)
      .catch(() => {
        error = 'No pudimos cargar el inicio de sesión. Revisa tu conexión y vuelve a abrir esta ventana.';
        pintar();
      });
  });
  // La casilla cambia solo el botón: redibujar todo el diálogo le quitaría el foco.
  cuerpo.addEventListener('change', (ev) => {
    const caja = ev.target as HTMLInputElement;
    if (!caja.matches('[data-acepta]')) return;
    acepta = caja.checked;
    const b = cuerpo.querySelector<HTMLButtonElement>('[data-cuenta="entrar"], [data-cuenta="aceptar"]');
    if (!b) return;
    const listo = acepta && !ocupado && (b.dataset['cuenta'] === 'aceptar' || cliente !== null);
    b.disabled = !listo;
    if (listo) b.removeAttribute('aria-disabled');
    else b.setAttribute('aria-disabled', 'true');
  });
  cuerpo.addEventListener('click', (ev) => {
    const accion = (ev.target as Element).closest<HTMLElement>('[data-cuenta]')?.dataset['cuenta'];
    if (accion === 'entrar') void entrar();
    if (accion === 'aceptar') void aceptarTerminos();
    if (accion === 'salir') void salir();
    if (accion === 'borrar') void borrarCuenta();
  });
  // Con una sesión anterior en este navegador, se recupera sin esperar a que la persona abra la cuenta.
  if (leerPreferencia(MARCA_SESION) === '1') {
    esperarSesion();
    const luego = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 2000));
    luego(() => void cargarCliente().catch(() => {}));
  }
}
