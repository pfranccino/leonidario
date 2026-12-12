import { DESCRIPCION_PORTADA, descripcionZona, TITULO_PORTADA, tituloZona } from '../lib/textos-zona';
import { D, esMarcable, zonaPorId } from './datos';
import { estado } from './estado';

const ORIGEN = 'https://leonidario.app';
function ponerMeta(sel: string, atributo: 'content' | 'href', valor: string): void {
  const e = document.head.querySelector(sel);
  if (e && e.getAttribute(atributo) !== valor) e.setAttribute(atributo, valor);
}

/**
 * Título, descripción, canónica y etiquetas para compartir de la región actual, iguales a los de su página
 * (/vice-city, ...). Al cambiar de región sin recargar, el documento deja de mostrar los de la anterior (R11-2).
 */
export function ponerMetadatos(): void {
  if (!D.zonas.length) return;
  const z = zonaPorId(estado.zona);
  const portada = z.id === 'leonida';
  // El mismo total que la compilación (src/lib/zonas.ts): láminas marcables, sin las de misiones.
  const total = D.puntos.filter((p) => (portada || p.zona === z.id) && esMarcable(p) && !p.mision).length;
  const titulo = portada ? TITULO_PORTADA : tituloZona(z.nombre);
  const descripcion = portada ? DESCRIPCION_PORTADA : descripcionZona(z.nombre, total);
  const url = portada ? `${ORIGEN}/` : `${ORIGEN}/${z.id}`;
  if (document.title !== titulo) document.title = titulo;
  ponerMeta('meta[name="description"]', 'content', descripcion);
  ponerMeta('link[rel="canonical"]', 'href', url);
  ponerMeta('meta[property="og:url"]', 'content', url);
  ponerMeta('meta[property="og:title"]', 'content', titulo);
  ponerMeta('meta[property="og:description"]', 'content', descripcion);
  ponerMeta('meta[name="twitter:title"]', 'content', titulo);
  ponerMeta('meta[name="twitter:description"]', 'content', descripcion);
}

/** La dirección refleja la vista: la página de la zona (/vice-city, ...) y el punto abierto o la categoría. */
export function actualizarURL(): void {
  const u = new URL(location.href);
  u.pathname = estado.zona === 'leonida' ? '/' : `/${estado.zona}`;
  u.search = '';
  if (estado.punto) u.searchParams.set('punto', estado.punto);
  else if (estado.seccion) u.searchParams.set('cat', estado.seccion);
  history.replaceState(null, '', u);
  ponerMetadatos();
}
