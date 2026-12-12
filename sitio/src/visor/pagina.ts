// La página del álbum: banda con el avance, pestañas de zonas, filtros, "te faltan cerca" e índice de categorías.
import { catPorId, D, esMarcable, LEONIDA, punto, zonaPorId, type Categoria, type Punto, type Zona } from './datos';
import { cuentas, deZona, estado, POR_TANDA, puntosDe, todosDe } from './estado';
import { cerrarFicha, despegar, elegir, compartir, pegar, renderFicha, revelar } from './ficha';
import { glifo, glifoGrupo, icono } from './iconos';
import { centroVisible, mapa, pintarIrZona, volarA, zonaEn, zoomComo } from './mapa';
import { actualizarPin, giro, marcaDudosa, sincronizarMarcadores } from './pines';
import { avisar } from './avisos';
import { etiquetaCasillero, frase } from './textos';
import { actualizarURL } from './url';
import { $, $opcional, animar, cifra, dos, esc, guardarPreferencia } from './util';

const album = $('#album');
const pagina = $('#pagina');
const vista = $('#vista');
const indiceEl = $('#indice');
const vacio = $('#vacio');
const ficha = $('#ficha');

function renderBanda({ saltar = false } = {}): void {
  const zona = zonaPorId(estado.zona);
  const { total, pegadas } = cuentas(deZona(zona.id));
  album.dataset['zona'] = zona.id;
  $('#zona-nombre').textContent = zona.nombre;
  $('#contador-num').textContent = cifra(pegadas);
  $('#contador-total').textContent = ` de ${cifra(total)}`;
  $('#avance-relleno').style.setProperty('--avance', total ? String(pegadas / total) : '0');
  $('#banda-frase').textContent = frase(pegadas, total);
  if (saltar) animar($('#contador-num'), 'salta');
}

function renderZonas(): void {
  $('#zonas-lista').innerHTML = [LEONIDA, ...D.zonas]
    .map((z) => {
      const { total, pegadas } = cuentas(deZona(z.id));
      // El nombre accesible es lo que se ve ("Keys 0/652"); el detalle va en la descripción.
      // Enlace a la página de la región: se puede abrir en otra pestaña o copiar. Un clic normal cambia de zona aquí.
      // El enlace lleva la categoría abierta, igual que el cambio de zona aquí (R11-3).
      const ruta = z.id === LEONIDA.id ? '/' : `/${z.id}`;
      const href = `${ruta}${estado.seccion ? `?cat=${encodeURIComponent(estado.seccion)}` : ''}`;
      return `<li><a class="zona-tab" href="${href}" data-zona="${z.id}"${z.id === estado.zona ? ' aria-current="page"' : ''}
      aria-describedby="desc-zona-${z.id}"><span>${esc(z.corto)}</span> <span class="zona-tab-cuenta">${cifra(pegadas)}/${cifra(total)}</span></a>
      <span id="desc-zona-${z.id}" hidden>${esc(z.nombre)}: ${cifra(pegadas)} de ${cifra(total)} láminas pegadas.</span></li>`;
    })
    .join('');
}

function htmlInterruptorMisiones(): string {
  // Mientras están ocultas no se dice cuántas hay: el número también cuenta algo de la historia.
  const enZona = D.categorias.flatMap((c) => todosDe(estado.zona, c.id)).filter((p) => p.mision).length;
  const cuenta = estado.misiones ? `<span class="filtro-cuenta">${cifra(enZona)}</span>` : '';
  const estadoTexto = estado.misiones ? `Visibles, ${enZona} en esta zona` : 'Ocultas para no arruinarte la historia';
  return `<li><button class="filtro filtro--misiones" type="button" data-misiones aria-pressed="${estado.misiones}" aria-describedby="desc-misiones">
    <span class="filtro-nombre">Misiones</span> ${cuenta}</button>
    <span id="desc-misiones" hidden>Contenido de misiones: ${estadoTexto}.</span></li>`;
}

function renderFiltros(): void {
  const puntos = deZona(estado.zona);
  $('#filtros-lista').innerHTML =
    D.grupos
      .map((g) => {
        const delGrupo = puntos.filter((p) => catPorId(p.cat).grupo === g.id);
        const { total, pegadas, todos } = cuentas(delGrupo);
        const visible = !estado.ocultos.has(g.id);
        const cuenta = g.marcable ? `${cifra(pegadas)}/${cifra(total)}` : cifra(todos);
        const leida = g.marcable
          ? `${pegadas} de ${total} pegadas en esta zona`
          : `${todos} en esta zona, no cuentan para el álbum`;
        return `<li><button class="filtro" type="button" data-grupo="${g.id}" aria-pressed="${visible}" aria-describedby="desc-grupo-${g.id}">
      <span class="filtro-icono">${glifoGrupo(g.id)}</span><span class="filtro-nombre">${esc(g.nombre)}</span> <span class="filtro-cuenta">${cuenta}</span></button>
      <span id="desc-grupo-${g.id}" hidden>${leida}. ${visible ? 'Se ven en el mapa y en la página.' : 'Ocultos en el mapa y en la página.'}</span></li>`;
      })
      .join('') + htmlInterruptorMisiones();
}

export function htmlLamina(p: Punto, { grande = false } = {}): string {
  const marcable = esMarcable(p);
  const clases = ['lamina'];
  if (grande) clases.push('lamina--grande');
  if (!marcable) clases.push('es-lugar');
  else if (estado.encontrados.has(p.id)) clases.push('es-pegada');
  if (p.sinVerificar) clases.push('es-dudosa');
  const num = marcable
    ? `<span class="lamina-num">${dos(p.numero)}</span>`
    : '<span class="lamina-num" aria-hidden="true"></span>';
  const nombre = grande ? '' : `<span class="lamina-nombre">${esc(p.corto)}</span>`;
  return `<span class="${clases.join(' ')}" data-zona="${p.zona}" style="--giro:${giro(p)}"${grande ? ' aria-hidden="true"' : ''}>${num} ${glifo(p.cat)}${nombre}${marcaDudosa(p)}</span>`;
}

function htmlCasilleros(cat: Categoria, zona: Zona): string {
  const puntos = puntosDe(zona.id, cat.id);
  if (puntos.length === 0) {
    return `<p class="seccion-nota">No hay ${esc(cat.nombre.toLowerCase())} en ${esc(zona.nombre)}. El mapa sigue mostrando solo esta categoría en toda Leonida.</p>
      <button class="boton boton-secundario" type="button" data-cerrar-seccion>Ver todas las categorías</button>`;
  }
  const visibles = puntos.slice(0, estado.mostrar);
  const resto = puntos.length - visibles.length;
  const casillas = visibles
    .map(
      (
        p,
      ) => `<li><button class="casillero" type="button" data-punto="${esc(p.id)}" aria-label="${esc(etiquetaCasillero(p))}"
      ${estado.punto === p.id ? 'aria-current="true"' : ''}>${htmlLamina(p)}</button></li>`,
    )
    .join('');
  return `<p class="seccion-nota">El mapa muestra solo esta categoría.</p>
    <ol class="casilleros">${casillas}</ol>
    ${resto > 0 ? `<button class="boton boton-secundario mas" type="button" data-mas>Ver ${cifra(Math.min(resto, POR_TANDA))} más de ${cifra(resto)}</button>` : ''}`;
}

function renderIndice(): void {
  const zona = zonaPorId(estado.zona);
  const grupos = D.grupos.filter((g) => !estado.ocultos.has(g.id));
  const bloques = grupos
    .map((g) => {
      const cats = D.categorias.filter(
        (c) => c.grupo === g.id && (puntosDe(zona.id, c.id).length > 0 || c.id === estado.seccion),
      );
      if (cats.length === 0) return '';
      const filas = cats
        .map((c) => {
          const { total, pegadas, todos } = cuentas(puntosDe(zona.id, c.id));
          const abierta = estado.seccion === c.id;
          const completa = g.marcable && total > 0 && pegadas === total;
          const cuenta = g.marcable ? `${cifra(pegadas)}/${cifra(total)}` : cifra(todos);
          const leida = g.marcable ? `${pegadas} de ${total} pegadas` : `${todos} lugares`;
          return `<li class="seccion${abierta ? ' es-abierta' : ''}${completa ? ' es-completa' : ''}">
        <button class="seccion-cabeza" type="button" data-seccion="${c.id}" aria-expanded="${abierta}" aria-controls="seccion-${c.id}"
          aria-describedby="desc-cat-${c.id}" style="--avance:${g.marcable && total ? pegadas / total : 0}">
          ${glifo(c.id)}<span class="seccion-nombre">${esc(c.nombre)}</span> <span class="seccion-cuenta">${cuenta}</span>${icono('caret-up')}
        </button>
        <span id="desc-cat-${c.id}" hidden>${leida}.</span>
        <div class="seccion-cuerpo" id="seccion-${c.id}"${abierta ? '' : ' hidden'}>${abierta ? htmlCasilleros(c, zona) : ''}</div>
      </li>`;
        })
        .join('');
      return `<h3 class="indice-grupo">${esc(g.nombre)}${g.marcable ? '' : ' <span>(no cuentan para el álbum)</span>'}</h3><ul class="secciones">${filas}</ul>`;
    })
    .join('');

  indiceEl.innerHTML = bloques;
  if (grupos.length === 0) {
    vacio.hidden = false;
    vacio.innerHTML = `<p>Ocultaste todos los grupos. No queda ninguna lámina a la vista en esta página.</p>
      <button class="boton boton-secundario" type="button" data-mostrar-todo>Mostrar los cinco grupos</button>`;
  } else if (!bloques) {
    vacio.hidden = false;
    vacio.innerHTML = `<p>Esta página está en blanco: no hay láminas en ${esc(zona.nombre)} con estos grupos.</p>`;
  } else {
    vacio.hidden = true;
    vacio.innerHTML = '';
  }
}

// Las láminas que faltan en la zona, de la más cercana a la más lejana de lo que estás mirando.
// Respeta los grupos ocultos, las misiones y la categoría abierta, igual que el mapa.
const MAX_FALTAN = 24;
function pendientesDe(zonaId: string): Punto[] {
  const grupos = D.grupos.filter((g) => g.marcable && !estado.ocultos.has(g.id));
  return grupos
    .flatMap((g) => D.categorias.filter((c) => c.grupo === g.id && (!estado.seccion || c.id === estado.seccion)))
    .flatMap((c) => puntosDe(zonaId, c.id))
    .filter((p) => !estado.encontrados.has(p.id));
}
const porCercania = (lista: Punto[], lat: number, lng: number): Punto[] =>
  lista
    .map((p): [number, Punto] => [(p.latlng[0] - lat) ** 2 + (p.latlng[1] - lng) ** 2, p])
    .sort((a, b) => a[0] - b[0])
    .map(([, p]) => p);

/** La lámina que falta más cerca de la que acabas de abrir, en la misma zona y con los mismos filtros. */
export function siguientePendiente(p: Punto): Punto | null {
  return (
    porCercania(
      pendientesDe(p.zona).filter((q) => q.id !== p.id),
      p.latlng[0],
      p.latlng[1],
    )[0] ?? null
  );
}

// La lista de pendientes se rehace en un momento libre, fuera del cuadro en que termina un zoom o un arrastre o en que
// cambia un filtro; varias llamadas seguidas se juntan en una (Safari no tiene requestIdleCallback). Al ejecutarse
// vuelve a mirar el estado. Mientras alguien recorre sus casilleros con el teclado no se reemplaza: queda pendiente y
// se rehace cuando el foco sale de la lista, con un único listener instalado en instalarPagina (revisión Codex 10).
let faltanProgramada = false;
let faltanTrasFoco = false;
export function pedirFaltan(): void {
  if (faltanProgramada) return;
  faltanProgramada = true;
  const hacer = (): void => {
    faltanProgramada = false;
    if (estado.hoja === 'minima' || estado.punto) return;
    if ($('#faltan-lista').contains(document.activeElement)) {
      faltanTrasFoco = true;
      return;
    }
    faltanTrasFoco = false;
    renderFaltan();
  };
  if ('requestIdleCallback' in window) requestIdleCallback(hacer, { timeout: 300 });
  else setTimeout(hacer, 50);
}

export function renderFaltan(): void {
  if (!D.puntos.length) return; // el mapa se mueve antes de que lleguen los puntos
  const lista = $('#faltan-lista');
  lista.classList.remove('cargando');
  const zona = zonaPorId(estado.zona);
  const pendientes = pendientesDe(zona.id);
  const total = pendientes.length;
  if (total === 0) {
    lista.innerHTML = '';
    $('#faltan-titulo').textContent = 'No te falta nada a la vista';
    return;
  }
  // "Cerca" solo es verdad si el mapa muestra esta zona; si muestra otra, el título nombra la zona de la página.
  const c = centroVisible();
  const mapaEnOtra = D.poligonos.length > 0 && zonaEn(c)?.id !== zona.id;
  const cerca = porCercania(pendientes, c.lat, c.lng).slice(0, MAX_FALTAN);
  $('#faltan-titulo').textContent = mapaEnOtra
    ? `Te faltan en ${zona.nombre}`
    : total > MAX_FALTAN
      ? 'Te faltan cerca'
      : `Te ${total === 1 ? 'falta' : 'faltan'} ${cifra(total)} aquí`;
  lista.innerHTML = cerca
    .map(
      (p) =>
        `<li><button class="casillero" type="button" data-punto="${esc(p.id)}" aria-label="${esc(etiquetaCasillero(p))}">${htmlLamina(p)}</button></li>`,
    )
    .join('');
}

export function renderPagina({ cambiaZona = false, saltar = false } = {}): void {
  renderBanda({ saltar });
  if (!estado.punto) renderFaltan();
  renderZonas();
  renderFiltros();
  pagina.classList.toggle('con-ficha', Boolean(estado.punto));
  album.dataset['vista'] = estado.punto ? 'ficha' : 'pagina';
  if (estado.punto) {
    vista.hidden = true;
    ficha.hidden = false;
    renderFicha(punto(estado.punto));
  } else {
    ficha.hidden = true;
    vista.hidden = false;
    renderIndice();
  }
  if (cambiaZona) animar(pagina, 'cambia');
  pintarIrZona();
}

function mostrarPestana(id: string): void {
  // Solo desplaza la fila de pestañas, sin mover la página.
  const tab = $opcional(`.zona-tab[data-zona="${id}"]`);
  const fila = $('#zonas-lista');
  if (tab) fila.scrollLeft = Math.max(0, tab.offsetLeft - fila.offsetLeft - 16);
}

export function cambiarZona(id: string, { mover }: { mover: boolean }): void {
  const anterior = estado.punto;
  estado.zona = id;
  estado.punto = null;
  estado.mostrar = POR_TANDA;
  renderPagina({ cambiaZona: true });
  mostrarPestana(id);
  if (anterior) {
    sincronizarMarcadores();
    actualizarPin(punto(anterior));
  }
  actualizarURL();
  if (mover) volarA(zonaPorId(id).centro, id === LEONIDA.id ? mapa.getMinZoom() : zoomComo(2.5));
}

function abrirSeccion(id: string): void {
  estado.seccion = estado.seccion === id ? null : id;
  estado.mostrar = POR_TANDA;
  renderIndice();
  renderZonas(); // los enlaces a las regiones llevan la categoría abierta
  sincronizarMarcadores();
  pedirFaltan();
  actualizarURL();
  $opcional(`.seccion-cabeza[data-seccion="${id}"]`)?.focus({ preventScroll: true });
}

function alternarMisiones(): void {
  estado.misiones = !estado.misiones;
  guardarPreferencia('leonidario:misiones', estado.misiones ? 'visibles' : 'ocultas');
  estado.mostrar = POR_TANDA;
  // Al ocultarlas, también se cierra una ficha de misión abierta y se olvidan las vistas una por una.
  if (!estado.misiones) {
    estado.revelados.clear();
    const abierto = estado.punto ? punto(estado.punto) : null;
    if (abierto?.mision) {
      estado.punto = null;
      actualizarPin(abierto);
      actualizarURL();
    }
  }
  sincronizarMarcadores();
  renderPagina();
  $opcional('[data-misiones]')?.focus({ preventScroll: true });
  avisar(
    estado.misiones ? 'Misiones a la vista. Bajo tu responsabilidad.' : 'Misiones ocultas. La historia queda intacta.',
  );
}

export function instalarPagina(): void {
  const lista = $('#faltan-lista');
  lista.addEventListener('focusout', (ev) => {
    // Pasar de un casillero a otro de la lista no cuenta como salir.
    if (faltanTrasFoco && !lista.contains(ev.relatedTarget as Node | null)) pedirFaltan();
  });
  pagina.addEventListener('click', (ev) => {
    const objetivo = ev.target as Element;
    const zonaTab = objetivo.closest<HTMLElement>('.zona-tab');
    // Con Ctrl, Cmd, Shift o el botón del medio, el enlace se abre aparte como cualquier enlace.
    const aparte = ev instanceof MouseEvent && (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button !== 0);
    // Mientras no hay datos (cargando, o falló la descarga) el enlace navega a la página de la región (R11-1).
    if (zonaTab && !aparte && D.zonas.length > 0) {
      ev.preventDefault();
      const id = zonaTab.dataset['zona'] ?? estado.zona;
      cambiarZona(id, { mover: true });
      $opcional(`.zona-tab[data-zona="${id}"]`)?.focus({ preventScroll: true });
      return;
    }

    const filtro = objetivo.closest<HTMLElement>('[data-grupo]');
    if (filtro) {
      const g = filtro.dataset['grupo'] ?? '';
      if (estado.ocultos.has(g)) estado.ocultos.delete(g);
      else estado.ocultos.add(g);
      // Una categoría abierta de un grupo que se oculta se cierra con él.
      if (estado.seccion && estado.ocultos.has(catPorId(estado.seccion).grupo)) {
        estado.seccion = null;
        renderZonas(); // los enlaces a las regiones dejan de llevar esa categoría
      }
      sincronizarMarcadores();
      renderFiltros();
      if (!estado.punto) renderIndice();
      pedirFaltan();
      actualizarURL();
      $opcional(`.filtro[data-grupo="${g}"]`)?.focus({ preventScroll: true });
      return;
    }

    if (objetivo.closest('[data-misiones]')) {
      alternarMisiones();
      return;
    }

    if (objetivo.closest('[data-mostrar-todo]')) {
      estado.ocultos.clear();
      sincronizarMarcadores();
      renderPagina();
      return;
    }

    const cabeza = objetivo.closest<HTMLElement>('.seccion-cabeza');
    if (cabeza) {
      abrirSeccion(cabeza.dataset['seccion'] ?? '');
      return;
    }

    if (objetivo.closest('[data-cerrar-seccion]')) {
      if (estado.seccion) abrirSeccion(estado.seccion);
      return;
    }

    if (objetivo.closest('[data-mas]')) {
      const desde = estado.mostrar;
      estado.mostrar += POR_TANDA;
      renderIndice();
      // El foco sigue en la primera lámina nueva, para no volver al principio de la lista.
      $opcional(`.seccion.es-abierta .casilleros li:nth-child(${desde + 1}) .casillero`)?.focus();
      return;
    }

    const casillero = objetivo.closest<HTMLElement>('.casillero');
    if (casillero) {
      elegir(casillero.dataset['punto'] ?? '');
      return;
    }

    const accion = objetivo.closest<HTMLElement>('[data-accion]');
    if (accion && estado.punto) {
      const p = punto(estado.punto);
      const que = accion.dataset['accion'];
      if (que === 'volver') cerrarFicha();
      if (que === 'pegar') pegar(p);
      if (que === 'despegar') despegar(p);
      if (que === 'compartir') void compartir(p);
      if (que === 'revelar') revelar(p);
      if (que === 'siguiente') elegir(accion.dataset['puntoSiguiente'] ?? '');
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && estado.punto && !document.querySelector('dialog[open]')) cerrarFicha();
  });
}
