// Inicio de sesión con Google (D-14). La cuenta se crea al entrar (POST /api/sesion) y desde ahí el progreso se
// guarda también en ella (D-22, progreso-cuenta.ts).
//
// Rendimiento: el SDK de Firebase (firebase-cliente.ts) no se baja al abrir el mapa. Se pide al abrir el diálogo
// de la cuenta, o en un momento libre si este navegador ya tenía una sesión (marca en localStorage).
import { avisar } from './avisos';
import type * as Cliente from './firebase-cliente';
import { icono } from './iconos';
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
let cuenta: EstadoCuenta = { pendientes: 0, detenida: null };

function cargarCliente(): Promise<typeof Cliente> {
  cargando ??= import('./firebase-cliente').then((m) => {
    cliente = m;
    m.observar((u) => {
      const antes = usuario?.uid;
      usuario = u;
      if (u) guardarPreferencia(MARCA_SESION, '1');
      else borrarMarca();
      if (u && u.uid !== antes) void registrar(u).then(() => alEntrar({ uid: u.uid, token: () => u.getIdToken() }));
      if (!u) alSalir();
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

/** Avisa al servidor: crea la cuenta la primera vez. */
async function registrar(u: Cliente.User): Promise<void> {
  try {
    const r = await fetch('/api/sesion', {
      method: 'POST',
      headers: { Authorization: `Bearer ${await u.getIdToken()}` },
    });
    if (!r.ok) throw new Error(String(r.status));
  } catch {
    error =
      'Entraste con Google, pero no pudimos registrar tu cuenta. Se vuelve a intentar la próxima vez que abras el sitio.';
    pintar();
  }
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
  if (!cliente || ocupado) return;
  ocupado = true;
  error = '';
  pintar();
  try {
    await cliente.entrarConGoogle();
    avisar('Listo, entraste a tu cuenta.');
  } catch (e) {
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

const LEGAL =
  '<p class="cuenta-legal">Al entrar aceptas los <a href="/terminos">términos de uso</a> y la <a href="/privacidad">política de privacidad</a>.</p>';

function notaProgreso(): string {
  if (cuenta.detenida) return `<p class="cuenta-error" role="status">${esc(cuenta.detenida)}</p>`;
  if (cuenta.pendientes === 0) return '<p>Tu progreso está guardado en tu cuenta.</p>';
  const n = cuenta.pendientes;
  return `<p>${n === 1 ? 'Falta 1 cambio' : `Faltan ${n} cambios`} por guardar en tu cuenta. Se suben solos cuando hay conexión.</p>`;
}

function pintar(): void {
  // El ícono se cambia solo cuando cambia la sesión: redibujarlo durante el toque dejaría al manejador que abre
  // el diálogo (acerca.ts) con un elemento que ya no está en la página.
  const conSesion = usuario ? 'si' : 'no';
  if (boton.dataset['sesion'] !== conSesion) {
    boton.dataset['sesion'] = conSesion;
    boton.innerHTML = icono(usuario ? 'user-circle-check' : 'user-circle');
    boton.setAttribute('aria-label', usuario ? 'Tu cuenta: sesión iniciada' : 'Entrar con tu cuenta');
  }
  const aviso = error ? `<p class="cuenta-error" role="alert">${esc(error)}</p>` : '';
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
  const listo = cliente !== null && !ocupado;
  const texto = !cliente ? 'Preparando…' : ocupado ? 'Esperando a Google…' : 'Continuar con Google';
  cuerpo.innerHTML = `<p>Sin cuenta, tu progreso vive solo en este navegador: se pierde si borras sus datos o cambias de teléfono. Entra con Google y se guarda también en tu cuenta.</p>
    <p>No mostramos tu nombre, tu correo ni tu foto a nadie.</p>${aviso}
    <button class="boton boton-principal" type="button" data-cuenta="entrar"${listo ? '' : ' disabled aria-disabled="true"'}>${texto}</button>${LEGAL}`;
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
  cuerpo.addEventListener('click', (ev) => {
    const accion = (ev.target as Element).closest<HTMLElement>('[data-cuenta]')?.dataset['cuenta'];
    if (accion === 'entrar') void entrar();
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
