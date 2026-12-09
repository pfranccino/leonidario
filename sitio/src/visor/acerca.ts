// Diálogos (búsqueda y "Acerca"), créditos de las fuentes y de los glifos, y borrar el progreso.
import { avisar } from './avisos';
import { D, punto } from './datos';
import { estado } from './estado';
import { abrirBuscador } from './buscador';
import { guardarProgreso } from './guardado';
import { renderPagina } from './pagina';
import { actualizarPin } from './pines';
import { progreso } from './progreso';
import { reiniciarCuenta, sincronizando } from './sincronizacion';
import { $, cifra, enlaceSeguro, esc } from './util';

const AUTORES_GLIFOS: Record<string, string> = {
  lorc: 'Lorc',
  delapouite: 'Delapouite',
  'john-colburn': 'John Colburn',
  skoll: 'Skoll',
  andymeneely: 'Andy Meneely',
};

export function renderFuentes(): void {
  $('#acerca-cuantos').textContent = cifra(D.puntos.length);
  $('#acerca-misiones').textContent = cifra(D.puntos.filter((p) => p.mision).length);
  $('#fuentes-lista').innerHTML = D.fuentes
    .map((f) => {
      const licencia = f.licenciaUrl
        ? `<a href="${enlaceSeguro(f.licenciaUrl)}" target="_blank" rel="noopener">${esc(f.licencia)}</a>`
        : esc(f.licencia);
      const aviso = f.aviso ? ` Aviso de la fuente: “${esc(f.aviso)}”.` : '';
      return `<li><a href="${enlaceSeguro(f.url)}" target="_blank" rel="noopener">${esc(f.nombre)}</a>,
      de ${esc(f.autor)}. Licencia ${licencia}. ${esc(f.uso)}${aviso}</li>`;
    })
    .join('');
  // Registro de cada glifo: título, autor y enlace al original en game-icons.net.
  const usados = [...D.grupos.map((g) => [g.nombre, g.glifo]), ...D.categorias.map((c) => [c.nombre, c.glifo])];
  $('#glifos-lista').innerHTML = usados
    .map(([nombre = '', ruta = '']) => {
      const [autor = '', archivo = ''] = ruta.split('/');
      const titulo = archivo.replace(/-/g, ' ').replace(/^./, (l) => l.toUpperCase());
      return `<li>${esc(nombre)}: <a href="${enlaceSeguro(`https://game-icons.net/1x1/${autor}/${archivo}.html`)}" target="_blank" rel="noopener">${esc(titulo)}</a>, de ${esc(AUTORES_GLIFOS[autor] ?? autor)}</li>`;
    })
    .join('');
}

export function instalarDialogos(): void {
  document.addEventListener('click', (ev) => {
    const objetivo = ev.target as Element;
    const abre = objetivo.closest<HTMLElement>('[data-abre]');
    if (abre) {
      ev.preventDefault();
      const d = document.getElementById(abre.dataset['abre'] ?? '');
      if (d instanceof HTMLDialogElement) {
        d.showModal();
        if (d.id === 'buscador') abrirBuscador();
      }
    }
    if (objetivo.closest('[data-cierra]')) objetivo.closest('dialog')?.close();
  });
  document.querySelectorAll('dialog').forEach((d) => {
    d.addEventListener('click', (ev) => {
      if (ev.target === d) d.close();
    });
  });

  // Borrar el progreso pide un segundo toque: no se puede deshacer.
  const botonBorrar = $('#reiniciar');
  let confirmar: ReturnType<typeof setTimeout> | null = null;
  botonBorrar.addEventListener('click', async () => {
    if (!confirmar) {
      botonBorrar.textContent = 'Toca otra vez para borrar todo';
      confirmar = setTimeout(() => {
        botonBorrar.textContent = 'Borrar mi progreso';
        confirmar = null;
      }, 5000);
      return;
    }
    clearTimeout(confirmar);
    confirmar = null;
    botonBorrar.textContent = 'Borrar mi progreso';
    // Con sesión se reinicia también el álbum de la cuenta. Si no se puede, no se borra nada.
    if (sincronizando() && !(await reiniciarCuenta())) {
      avisar('No pudimos borrar el progreso de tu cuenta. Revisa tu conexión y vuelve a intentar.');
      return;
    }
    const pegadas = [...estado.encontrados];
    estado.encontrados = new Set();
    progreso.sinPunto = [];
    guardarProgreso();
    renderPagina();
    pegadas.forEach((id) => actualizarPin(punto(id)));
    $<HTMLDialogElement>('#acerca').close();
    avisar(
      progreso.pendiente
        ? 'Álbum en blanco en esta página, pero no pudimos guardarlo.'
        : 'Progreso borrado. Álbum en blanco otra vez.',
    );
  });
}
