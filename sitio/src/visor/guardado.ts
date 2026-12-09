// Guardar el progreso y avisar cuando no se puede. La lógica del almacenamiento está en progreso.ts.
import { avisar } from './avisos';
import { D, punto, resolver } from './datos';
import { estado } from './estado';
import { ponerHoja } from './hoja';
import { icono } from './iconos';
import { renderPagina } from './pagina';
import { actualizarPin } from './pines';
import { progreso, type Catalogo } from './progreso';
import { $ } from './util';

const album = $('#album');
const avisoGuardado = $('#aviso-guardado');

export const catalogo: Catalogo = { existe: (id) => D.porId.has(id), resolver: (id) => resolver(id) };

export function guardarProgreso(): void {
  progreso.guardar(estado.encontrados);
  pintarAvisoGuardado();
}

export function pintarAvisoGuardado(): void {
  let texto = '';
  let acciones = '';
  const reintentar = `<button class="boton boton-secundario" type="button" data-guardado="reintentar">${icono('arrow-clockwise')} Volver a intentar</button>`;
  if (progreso.modo === 'protegido') {
    texto =
      'No pudimos leer tu progreso guardado ni hacer una copia, así que lo dejamos como estaba. Lo que marques ahora no se va a guardar.';
    acciones = `${reintentar}<button class="boton boton-secundario" type="button" data-guardado="cero">Empezar de cero</button>`;
  } else if (progreso.modo === 'sin-acceso') {
    texto =
      'Este navegador no nos deja leer ni guardar tu progreso. Puedes marcar láminas, pero se pierden al recargar o cerrar la página.';
    acciones = reintentar;
  } else if (progreso.fallo) {
    texto =
      'No pudimos guardar tu progreso en este navegador. Hay cambios sin guardar que pueden perderse al recargar o cerrar esta página.';
    acciones = reintentar;
  } else if (progreso.respaldo) {
    texto = 'No pudimos leer tu progreso guardado. Guardamos una copia del original y empezamos de cero.';
    acciones = '<button class="boton boton-secundario" type="button" data-guardado="entendido">Entendido</button>';
  }
  const estaba = !avisoGuardado.hidden;
  avisoGuardado.hidden = !texto;
  if (!texto) {
    avisoGuardado.innerHTML = '';
    return;
  }
  avisoGuardado.innerHTML = `${icono('warning')}<p>${texto}</p><div class="aviso-guardado-acciones">${acciones}</div>`;
  // Si la hoja estaba casi cerrada, sube para que el aviso se vea.
  if (!estaba && estado.hoja === 'minima') ponerHoja('asomada');
}

function reintentarGuardado(): void {
  const resultado = progreso.reintentar(estado.encontrados, catalogo, (ids) =>
    ids.forEach((id) => actualizarPin(punto(id))),
  );
  pintarAvisoGuardado();
  if (resultado === 'sigue-sin-acceso') return avisar('El navegador sigue sin dejarnos guardar.');
  if (resultado === 'sin-copia')
    return avisar('Todavía no pudimos hacer la copia. Tu progreso guardado sigue intacto.');
  if (resultado === 'fallo') return avisar('Todavía no pudimos guardar. Tus cambios siguen en esta página.');
  renderPagina();
  avisar('Listo. Tu progreso quedó guardado.');
}

// Solo en modo protegido: reemplaza lo guardado que no se pudo leer. Pide un segundo toque.
let confirmarCero: ReturnType<typeof setTimeout> | null = null;
function empezarDeCero(boton: HTMLElement): void {
  if (!confirmarCero) {
    boton.textContent = 'Toca otra vez para reemplazarlo';
    confirmarCero = setTimeout(() => {
      confirmarCero = null;
      pintarAvisoGuardado();
    }, 5000);
    return;
  }
  clearTimeout(confirmarCero);
  confirmarCero = null;
  progreso.empezarDeCero(estado.encontrados);
  pintarAvisoGuardado();
  if (!progreso.fallo) avisar('Empezamos de cero. Lo que marques se guarda desde ahora.');
}

export function instalarGuardado(): void {
  avisoGuardado.addEventListener('click', (e) => {
    const boton = (e.target as Element).closest<HTMLElement>('[data-guardado]');
    if (!boton) return;
    const accion = boton.dataset['guardado'];
    if (accion === 'reintentar') reintentarGuardado();
    else if (accion === 'cero') empezarDeCero(boton);
    else if (accion === 'entendido') {
      progreso.respaldo = false;
      pintarAvisoGuardado();
      album.focus();
    }
  });

  // Con cambios sin guardar, el navegador pregunta antes de recargar o cerrar.
  addEventListener('beforeunload', (e) => {
    if (!progreso.pendiente) return;
    e.preventDefault();
    e.returnValue = '';
  });
}
