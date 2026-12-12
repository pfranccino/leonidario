// Ficha de un punto: abrirla, pegar o despegar la lámina, compartirla y mostrar boca abajo las de misiones.
import { avisar } from './avisos';
import { catPorId, D, esMarcable, punto, resolver, zonaPorId, type Punto } from './datos';
import { cuentas, deZona, estado, puntosDe, tapado } from './estado';
import { guardarProgreso } from './guardado';
import { ponerHoja } from './hoja';
import { icono } from './iconos';
import { mapa, volarA, zoomComo } from './mapa';
import { htmlLamina, renderPagina, siguientePendiente } from './pagina';
import { actualizarPin, sincronizarMarcadores } from './pines';
import { registrarCambio } from './sincronizacion';
import { actualizarURL } from './url';
import { $, $opcional, animar, dos, enlaceSeguro, esc, escritorio } from './util';

const pagina = $('#pagina');
const ficha = $('#ficha');

// Lámina boca abajo: se ve la categoría y la zona, nunca el nombre ni la nota, hasta que la persona decide.
function renderFichaTapada(p: Punto): void {
  const zona = zonaPorId(p.zona);
  const cat = catPorId(p.cat);
  ficha.dataset['zona'] = p.zona;
  ficha.innerHTML = `
    <div class="ficha-cabeza">
      <button class="ficha-volver" type="button" data-accion="volver">${icono('arrow-left')} Página de ${esc(zona.nombre)}</button>
    </div>
    <div class="ficha-cuerpo">
      <span class="lamina lamina--grande es-tapada" aria-hidden="true">${icono('question')}</span>
      <div>
        <h2 class="ficha-nombre" id="ficha-nombre" tabindex="-1">Lámina con contenido de misiones</h2>
        <p class="ficha-tapada-texto">Su nombre o su nota hablan de misiones o de la historia. Si todavía no llegas ahí, mejor no mirar.</p>
        <dl class="ficha-datos"><div><dt>Categoría</dt><dd>${esc(cat.nombre)}</dd></div><div><dt>Zona</dt><dd>${esc(zona.nombre)}</dd></div></dl>
      </div>
    </div>
    <div class="ficha-acciones ficha-acciones--en-linea"><button class="boton boton-secundario" type="button" data-accion="revelar">Ver esta lámina igual</button></div>`;
}

// Con la lámina pegada, en el lugar de "La encontré" queda la siguiente que falta cerca: un toque de más
// abre otra lámina en vez de despegar la que acabas de pegar.
function htmlTrasPegar(p: Punto): string {
  const siguiente = siguientePendiente(p);
  if (!siguiente)
    return '<button class="boton boton-secundario" type="button" data-accion="volver">Volver a la página</button>';
  return `<button class="boton boton-principal" type="button" data-accion="siguiente" data-punto-siguiente="${esc(siguiente.id)}">
    Siguiente que te falta cerca</button>`;
}

export function renderFicha(p: Punto): void {
  if (tapado(p)) return renderFichaTapada(p);
  const zona = zonaPorId(p.zona);
  const cat = catPorId(p.cat);
  const marcable = esMarcable(p);
  const pegada = estado.encontrados.has(p.id);
  const inspirado = p.real ? (p.real.split(',')[0] ?? '') : '';
  ficha.dataset['zona'] = p.zona;
  const datos = (
    [
      ['Categoría', esc(cat.nombre)],
      p.tipo && p.tipo !== cat.nombre ? ['Tipo', esc(p.tipo)] : null,
      p.area ? ['Sector', esc(p.area)] : null,
      inspirado ? ['Inspirado en', esc(inspirado)] : null,
      marcable && pegada
        ? [
            'En tu álbum',
            `Pegada <button class="ficha-despegar" type="button" data-accion="despegar">Despegar</button>`,
          ]
        : null,
      p.sinVerificar ? ['Sin verificar', 'nadie lo ha confirmado todavía'] : null,
      p.mision ? ['Misiones', 'su nota menciona misiones o la historia'] : null,
      p.ultimate ? ['Edición', 'solo está en la Ultimate Edition del juego'] : null,
      ['Fuente', `<a href="${enlaceSeguro(p.fuente.url)}" target="_blank" rel="noopener">${esc(p.fuente.nombre)}</a>`],
    ] satisfies ([string, string] | null)[]
  ).filter((d): d is [string, string] => d !== null);
  ficha.innerHTML = `
    <div class="ficha-cabeza">
      <button class="ficha-volver" type="button" data-accion="volver">${icono('arrow-left')} Página de ${esc(zona.nombre)}</button>
      <button class="boton-icono" type="button" data-accion="compartir" aria-label="Compartir este punto" title="Compartir">${icono('share-network')}</button>
    </div>
    <div class="ficha-cuerpo">
      ${htmlLamina(p, { grande: true })}
      <div>
        <h2 class="ficha-nombre" id="ficha-nombre" tabindex="-1">${marcable ? `<span class="visualmente-oculto">Número ${dos(p.numero)}: </span>` : ''}${esc(p.nombre)}</h2>
        <dl class="ficha-datos">${datos.map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`).join('')}</dl>
      </div>
    </div>
    ${
      marcable
        ? `<div class="ficha-acciones">${
            pegada
              ? htmlTrasPegar(p)
              : `<button class="boton boton-principal" type="button" data-accion="pegar">${icono('check')} La encontré</button>`
          }</div>`
        : '<p class="ficha-lugar">Es un lugar del mapa, no una lámina: no cuenta para tu álbum.</p>'
    }
    ${p.texto ? `<div class="ficha-nota"><p class="ficha-nota-titulo">Nota de ${esc(p.fuente.nombre)}, en inglés</p><p lang="en">${esc(p.texto)}</p></div>` : ''}`;
}

export function elegir(idPedido: string, { enfocar = true } = {}): void {
  const id = resolver(idPedido);
  const p = D.porId.get(id);
  if (!p) return;
  const anterior = estado.punto;
  estado.punto = id;
  estado.zona = p.zona;
  if (!escritorio.matches && estado.hoja === 'minima') ponerHoja('asomada');
  renderPagina();
  pagina.scrollTop = 0;
  sincronizarMarcadores();
  if (anterior && anterior !== id) actualizarPin(punto(anterior));
  // Boca abajo tampoco se muestra dónde está: la ubicación también puede contar la historia.
  if (!tapado(p)) {
    actualizarPin(p);
    volarA(p.latlng, Math.max(mapa.getZoom(), zoomComo(3)));
  }
  actualizarURL();
  if (enfocar) $opcional('#ficha-nombre')?.focus({ preventScroll: true });
}

export function revelar(p: Punto): void {
  estado.revelados.add(p.id);
  renderPagina();
  sincronizarMarcadores();
  actualizarPin(p);
  volarA(p.latlng, Math.max(mapa.getZoom(), zoomComo(3)));
  $opcional('#ficha-nombre')?.focus({ preventScroll: true });
}

export function cerrarFicha(): void {
  const id = estado.punto;
  estado.punto = null;
  renderPagina();
  sincronizarMarcadores();
  if (id) {
    actualizarPin(punto(id));
    $opcional(`.casillero[data-punto="${CSS.escape(id)}"]`)?.focus({ preventScroll: false });
  }
  actualizarURL();
}

export function pegar(p: Punto): void {
  estado.encontrados.add(p.id);
  guardarProgreso();
  void registrarCambio(p.id, 1);
  renderPagina({ saltar: true });
  animar($opcional('.ficha .lamina--grande'), 'pegando');
  actualizarPin(p, { pegando: true });
  $opcional('.ficha-acciones .boton')?.focus({ preventScroll: true });
  const zona = zonaPorId(p.zona);
  const enZona = cuentas(deZona(p.zona));
  const enCat = cuentas(puntosDe(p.zona, p.cat));
  if (enZona.pegadas === enZona.total) avisar(`Página de ${zona.nombre} completa. Ni la policía te sigue el ritmo.`);
  else if (enCat.pegadas === enCat.total) avisar(`${catPorId(p.cat).nombre} de ${zona.nombre}: completo. Siguiente.`);
  else avisar('Pegada. Una menos.', { accion: { texto: 'Deshacer', hacer: () => despegar(p, { deshaciendo: true }) } });
}

export function despegar(p: Punto, { deshaciendo = false } = {}): void {
  estado.encontrados.delete(p.id);
  guardarProgreso();
  void registrarCambio(p.id, 0);
  renderPagina();
  actualizarPin(p);
  $opcional('[data-accion="pegar"]')?.focus({ preventScroll: true });
  avisar(deshaciendo ? 'Listo, la despegamos.' : 'Despegada. Pasa en las mejores familias.');
}

export async function compartir(p: Punto): Promise<void> {
  const url = `${location.href.split(/[?#]/)[0]}?punto=${encodeURIComponent(p.id)}`;
  const cat = catPorId(p.cat);
  const zona = zonaPorId(p.zona).nombre;
  const texto = esMarcable(p) ? `${cat.nombre} ${dos(p.numero)} de ${zona}: ${p.nombre}` : `${p.nombre}, ${zona}`;
  if ('share' in navigator) {
    try {
      await navigator.share({ title: `${p.nombre} | Leonidario`, text: texto, url });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return; // la persona cerró el menú de compartir
      // Si el sistema no deja compartir, se copia el enlace.
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    avisar('Enlace copiado. Pásaselo a quien quieras.');
  } catch {
    avisar('No pudimos copiar el enlace. Cópialo desde la barra de direcciones.');
  }
}
