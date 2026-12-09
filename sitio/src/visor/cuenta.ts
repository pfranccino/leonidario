// Inicio de sesión con Google (D-14). La cuenta se crea al entrar (POST /api/sesion). El progreso todavía se
// guarda solo en el navegador: la sincronización con la cuenta llega con D-22.
//
// Rendimiento: el SDK de Firebase (firebase-cliente.ts) no se baja al abrir el mapa. Se pide al abrir el diálogo
// de la cuenta, o en un momento libre si este navegador ya tenía una sesión (marca en localStorage).
import { avisar } from './avisos';
import type * as Cliente from './firebase-cliente';
import { icono } from './iconos';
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

function cargarCliente(): Promise<typeof Cliente> {
  cargando ??= import('./firebase-cliente').then((m) => {
    cliente = m;
    m.observar((u) => {
      const antes = usuario?.uid;
      usuario = u;
      if (u) guardarPreferencia(MARCA_SESION, '1');
      else borrarMarca();
      if (u && u.uid !== antes) void registrar(u);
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

const NOTA_PROGRESO =
  '<p>Por ahora tu progreso se sigue guardando solo en este navegador. Pronto se va a guardar también en tu cuenta, para que no lo pierdas si cambias de teléfono.</p>';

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
    cuerpo.innerHTML = `<p>${quien}</p>${NOTA_PROGRESO}${aviso}
      <button class="boton boton-secundario" type="button" data-cuenta="salir"${ocupado ? ' disabled' : ''}>Cerrar sesión</button>`;
    return;
  }
  const listo = cliente !== null && !ocupado;
  const texto = !cliente ? 'Preparando…' : ocupado ? 'Esperando a Google…' : 'Continuar con Google';
  cuerpo.innerHTML = `<p>Entra con tu cuenta de Google. No mostramos tu nombre, tu correo ni tu foto a nadie.</p>${NOTA_PROGRESO}${aviso}
    <button class="boton boton-principal" type="button" data-cuenta="entrar"${listo ? '' : ' disabled aria-disabled="true"'}>${texto}</button>`;
}

export function instalarCuenta(): void {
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
  });
  // Con una sesión anterior en este navegador, se recupera sin esperar a que la persona abra la cuenta.
  if (leerPreferencia(MARCA_SESION) === '1') {
    const luego = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 2000));
    luego(() => void cargarCliente().catch(() => {}));
  }
}
