// El mapa de Leaflet: sistema de coordenadas, zoom, vuelos, nombres de lugares y el botón "Ir a otra zona".
import { D, punto, type LatLng } from './datos';
import { estado } from './estado';
import { alturaTapada } from './hoja';
import { icono } from './iconos';
import { L, type Leaflet } from './leaflet';
import { cambiarZona, pedirFaltan } from './pagina';
import { $, $opcional, esc, movimientoReducido } from './util';
import { indiceZonaEn } from './zonas';

// El marco de los puntos: píxeles del zoom 3 del primer mapa base (el póster recortado), divididos por 8. Los
// datos guardan lat y lng en este marco (D-07), así que no cambia aunque cambie la imagen del mapa.
const ANCHO = 2611;
const ALTO = 3647;
export const limites = L.latLngBounds([
  [-ALTO / 8, 0],
  [0, ANCHO / 8],
]);

// Las teselas (gtadb.org, igual que Open GTA 6 Map) usan las coordenadas del juego: 1024 unidades por lado en el
// zoom 0, una unidad = 32 m. Este sistema de coordenadas pasa el marco de los puntos a esas unidades con
// mapa/calibracion_ogm.json (lng = ax·x + bx; lat = −(ay·y + by)), la inversa exacta de la importación: los
// puntos no se mueven. En el zoom z, una unidad mide 2^z px.
const CAL = { ax: 0.7200007934700862, bx: -123.61465168388148, ay: 0.7270032539678729, by: -125.77362746627247 };
const crs = L.extend({}, L.CRS.Simple, {
  transformation: new L.Transformation(1 / CAL.ax, -CAL.bx / CAL.ax, -1 / CAL.ay, -CAL.by / CAL.ay),
});
// Una unidad del juego/32 mide 0,72 de las del marco: el mismo encuadre queda medio zoom más abajo.
// zoomComo(z) da el zoom que muestra lo mismo que el zoom z del marco anterior; así se leen los números de abajo.
const DESFASE_ZOOM = Math.log2(Math.sqrt(CAL.ax * CAL.ay));
export const zoomComo = (z: number): number => z + DESFASE_ZOOM;

const caja = $('#mapa');

export const mapa = L.map(caja, {
  crs,
  minZoom: 0,
  // El mapa llega al zoom 6 (2 px por metro, la resolución original); el 7 amplía para apuntar a un punto exacto.
  maxZoom: 7,
  zoomSnap: 0.5,
  zoomDelta: 0.5,
  maxBounds: limites.pad(0.12),
  maxBoundsViscosity: 0.9,
  zoomControl: false,
  attributionControl: true,
});

let vueloEnCurso = false;
function alTerminarMovimiento(): void {
  pintarIrZona();
  if (estado.hoja !== 'minima' && !estado.punto) pedirFaltan();
}
/** Deja el punto en el centro de la parte visible del mapa. "rapido" usa la animación de zoom de Leaflet en vez de un vuelo. */
let vueloActual = 0;
export function volarA(latlng: Leaflet.LatLngExpression, zoom: number, { rapido = false } = {}): void {
  const tapa = alturaTapada();
  const destino = mapa.unproject(mapa.project(latlng, zoom).add([0, tapa / 2]), zoom);
  const id = ++vueloActual;
  vueloEnCurso = true;
  // Red de seguridad por si el moveend no llega (solo hace falta con animación).
  const temporizador = movimientoReducido.matches ? undefined : setTimeout(() => terminar(), 1200);
  // El manejador general de moveend se salta el trabajo durante un vuelo: lo hace el cierre del vuelo, una sola vez.
  // Cada cierre limpia su listener y su temporizador, y el de un vuelo ya reemplazado por otro no hace nada
  // (revisión Codex 10, N8).
  const terminar = (): void => {
    mapa.off('moveend', terminar);
    clearTimeout(temporizador);
    if (id !== vueloActual) return;
    vueloEnCurso = false;
    alTerminarMovimiento();
  };
  if (movimientoReducido.matches) {
    // Sin animación Leaflet termina dentro de la misma llamada: se cierra en el acto.
    mapa.setView(destino, zoom, { animate: false });
    terminar();
    return;
  }
  if (rapido) mapa.setView(destino, zoom, { animate: true });
  else mapa.flyTo(destino, zoom, { duration: 0.6 });
  // Se escucha después de empezar: detener una animación anterior emite su propio moveend dentro de la llamada.
  mapa.on('moveend', terminar);
}

export function centroVisible(): Leaflet.LatLng {
  const tam = mapa.getSize();
  return mapa.containerPointToLatLng([tam.x / 2, (tam.y - alturaTapada()) / 2]);
}

function zoomHaciaLoVisible(direccion: number, ev?: MouseEvent): void {
  const paso = (mapa.options.zoomDelta ?? 0.5) * (ev?.shiftKey ? 3 : 1);
  const zoom = Math.max(mapa.getMinZoom(), Math.min(mapa.getMaxZoom(), mapa.getZoom() + direccion * paso));
  const foco = estado.punto ? L.latLng(punto(estado.punto).latlng) : centroVisible();
  volarA(foco, zoom, { rapido: true });
}

/** Encuadre de una zona sin animación, con su centro en la parte visible del mapa. */
/** Leonida entera, en la parte del mapa que no tapa la hoja. */
export function verTodo(): void {
  mapa.fitBounds(limites, { paddingBottomRight: [0, alturaTapada()], animate: false });
}

export function verZona(centro: LatLng): void {
  mapa.setView(centro, zoomComo(2), { animate: false });
  mapa.panBy([0, alturaTapada() / 2], { animate: false });
}

export function zonaEn(ll: Leaflet.LatLng): (typeof D.zonas)[number] | undefined {
  return D.zonas[indiceZonaEn(ll.lat, ll.lng, D.poligonos)];
}

// La página se queda en la zona que elegiste: mover el mapa no la cambia sola.
// Si el mapa muestra otra zona, aparece un botón para ir a ella.
const irZona = $<HTMLButtonElement>('#ir-zona');
export function pintarIrZona(): void {
  const z = D.poligonos.length && !estado.punto ? zonaEn(centroVisible()) : undefined;
  // Con todo Leonida a la vista no hay "otra" zona a la que ir.
  const otra = z && estado.zona !== 'leonida' && z.id !== estado.zona ? z : null;
  irZona.hidden = !otra;
  document.body.toggleAttribute('data-ir-zona', Boolean(otra));
  if (!otra) return;
  irZona.dataset['zona'] = otra.id;
  $('#ir-zona-texto').textContent = `Ir a ${otra.nombre}`;
}

// Nombres sobre el mapa: el mapa propio no lleva texto en la imagen. Lejos se ven los distritos; al acercar,
// los barrios. Van sobre los pines (debajo, un pin cortaba el nombre a la mitad), pero no reciben toques:
// el pin de abajo se toca igual. Los lectores de pantalla los saltan: la zona y el sector ya están en la página.
export function dibujarRotulos(rotulos: readonly (readonly [string, number, number, number])[]): void {
  for (const [nombre, lat, lng, nivel] of rotulos) {
    L.marker([lat, lng], {
      pane: 'rotulos',
      interactive: false,
      keyboard: false,
      icon: L.divIcon({
        className: `rotulo rotulo--${nivel}`,
        iconSize: null as unknown as Leaflet.PointExpression,
        html: `<span aria-hidden="true">${esc(nombre)}</span>`,
      }),
    }).addTo(mapa);
  }
  pintarNivelRotulos();
}
function pintarNivelRotulos(): void {
  const z = mapa.getZoom();
  caja.classList.toggle('mapa--rotulos-1', z >= zoomComo(1) && z < zoomComo(4));
  caja.classList.toggle('mapa--rotulos-2', z >= zoomComo(3.5));
}
export function pintarLejania(): void {
  caja.classList.toggle('mapa--lejos', mapa.getZoom() < zoomComo(2));
}

export function instalarMapa(): void {
  // Los botones + y − acercan hacia el punto elegido, o hacia el centro de la parte visible del mapa.
  // El control de Leaflet acerca hacia el centro del contenedor, que en el celular queda tapado por la hoja.
  type ControlZoom = Leaflet.Control.Zoom & { _disabled: boolean; _map: Leaflet.Map };
  const ZoomHaciaLoVisible = L.Control.Zoom.extend({
    _zoomIn(this: ControlZoom, ev: MouseEvent) {
      if (!this._disabled && this._map.getZoom() < this._map.getMaxZoom()) zoomHaciaLoVisible(1, ev);
    },
    _zoomOut(this: ControlZoom, ev: MouseEvent) {
      if (!this._disabled && this._map.getZoom() > this._map.getMinZoom()) zoomHaciaLoVisible(-1, ev);
    },
  }) as typeof L.Control.Zoom;
  new ZoomHaciaLoVisible({
    position: 'topright',
    zoomInText: icono('plus'),
    zoomOutText: icono('minus'),
    zoomInTitle: 'Acercar',
    zoomOutTitle: 'Alejar',
  }).addTo(mapa);

  // El zoom mínimo depende de la pantalla: alejado del todo, Leonida entera llena el ancho o el alto
  // del mapa. Con un mínimo fijo en 0 quedaba chica, flotando en el mar.
  const ajustarZoomMinimo = (): void => {
    const tam = mapa.getSize();
    if (!tam.x || !tam.y) return;
    const a = mapa.project(limites.getNorthWest(), 0);
    const b = mapa.project(limites.getSouthEast(), 0);
    const z = Math.log2(Math.min(tam.x / Math.abs(b.x - a.x), tam.y / Math.abs(b.y - a.y)));
    mapa.setMinZoom(Math.min(Math.max(0, z), zoomComo(2)));
  };
  ajustarZoomMinimo();
  mapa.on('resize', ajustarZoomMinimo);
  mapa.attributionControl.setPrefix(false);
  mapa.attributionControl.setPosition('topleft');

  const panelRotulos = mapa.createPane('rotulos');
  panelRotulos.style.zIndex = '620'; // sobre los pines (600), bajo las etiquetas del punto elegido (650)
  panelRotulos.style.pointerEvents = 'none';

  irZona.addEventListener('click', () => {
    const id = irZona.dataset['zona'];
    if (!id) return;
    cambiarZona(id, { mover: false });
    pintarIrZona();
    // El botón desaparece: el foco pasa a la pestaña de la zona nueva.
    $opcional(`.zona-tab[data-zona="${id}"]`)?.focus({ preventScroll: true });
  });
  mapa.on('moveend', () => {
    if (!vueloEnCurso) alTerminarMovimiento();
  });
  mapa.on('zoomend', () => {
    pintarLejania();
    pintarNivelRotulos();
  });
}
