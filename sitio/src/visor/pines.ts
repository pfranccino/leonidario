// Pines y pilas sobre el mapa. Las láminas cercanas se apilan; al acercarte la pila se reparte.
// El punto elegido queda fuera de la pila.
import { catPorId, D, esMarcable, punto, type Punto } from './datos';
import { aLaVista, estado, tapado } from './estado';
import { elegir } from './ficha';
import { alturaTapada } from './hoja';
import { glifo, icono } from './iconos';
import { L, type Leaflet } from './leaflet';
import { mapa, zoomComo } from './mapa';
import { etiquetaPunto } from './textos';
import { animar, cifra, dos, esc, movimientoReducido } from './util';

// Cada lámina pegada queda torcida a su manera, siempre igual para el mismo número.
const GIROS = [-2.2, 1.6, -1.1, 2.4, -1.7, 0.9];
export const giro = (p: Punto): string => `${GIROS[p.numero % GIROS.length] ?? 0}deg`;
export const marcaDudosa = (p: Punto): string =>
  p.sinVerificar ? `<span class="marca-dudosa" aria-hidden="true">${icono('question')}</span>` : '';

type MarcadorPunto = Leaflet.Marker & { options: Leaflet.MarkerOptions & { puntoId: string } };

function iconoPila(pila: Leaflet.MarkerCluster): Leaflet.DivIcon {
  const hijos = pila.getAllChildMarkers() as MarcadorPunto[];
  const n = hijos.length;
  const votos: Record<string, number> = {};
  let marcables = 0;
  let pegadas = 0;
  for (const m of hijos) {
    const p = punto(m.options.puntoId);
    votos[p.zona] = (votos[p.zona] ?? 0) + 1;
    if (esMarcable(p)) {
      marcables += 1;
      if (estado.encontrados.has(p.id)) pegadas += 1;
    }
  }
  const zona = Object.keys(votos).reduce((a, b) => ((votos[b] ?? 0) > (votos[a] ?? 0) ? b : a));
  const completa = marcables > 0 && pegadas === marcables;
  const tam = n < 10 ? 32 : n < 100 ? 38 : n < 1000 ? 44 : 50;
  const lado = Math.max(44, tam + 10); // área táctil de 44 px como mínimo
  return L.divIcon({
    className: 'pila-pin',
    iconSize: [lado, lado],
    // Un montón de láminas, no una lámina: el número va en texto normal (cuántos puntos hay) y la franja de
    // abajo muestra cuánto de ese montón ya está pegado, en el color de la zona.
    html: `<span class="pila${completa ? ' es-completa' : ''}" data-zona="${zona}" style="--tam:${tam}px;--avance:${marcables ? pegadas / marcables : 0}">${cifra(n)}<span class="pila-avance" aria-hidden="true"></span><span class="visualmente-oculto"> puntos juntos${marcables ? `, ${pegadas} de ${marcables} láminas pegadas` : ''}. Acercar</span></span>`,
  });
}

const pilas = L.markerClusterGroup({
  chunkedLoading: true,
  // Al terminar la última tanda, una sincronización pedida mientras tanto se hace con el estado de ese momento.
  chunkProgress: (hechos: number, total: number) => {
    if (hechos < total) return;
    tandaEnCurso = false;
    if (resincronizar) {
      resincronizar = false;
      sincronizarMarcadores();
    }
  },
  showCoverageOnHover: false,
  zoomToBoundsOnClick: false,
  spiderfyOnMaxZoom: false,
  // Sin animación al juntar y separar pilas ni al abrir el abanico: el abanico se abre igual, de inmediato. La
  // animación forzaba un layout por cada cambio de nivel y era lo que más trababa el zoom (revisión Codex 10).
  animate: false,
  // Lejos se agrupa más para que el mapa no se llene de pilas; cerca, menos para ver cada lámina.
  // Ningún radio baja de 72 px: dos pilas no se enciman y cada una conserva su área táctil de 44 px. Son 1,5 veces los
  // radios anteriores (48, 52, 72, 96): con menos pilas y pines en el DOM, el celular deja de trabarse al terminar un
  // pellizco (decidido por Paul el 12 dic 2026, revisión Codex 10; mezcla de zonas medida en
  // docs/revisiones/datos-10-fluidez/mezcla-radio.txt).
  maxClusterRadius: (z: number) => (z >= zoomComo(4) ? 72 : z >= zoomComo(3) ? 78 : z >= zoomComo(2) ? 108 : 144),
  spiderLegPolylineOptions: { weight: 1.5, color: '#14181C', opacity: 0.6 },
  iconCreateFunction: iconoPila,
});

// Dos ajustes de markercluster 1.5.3 (versión fijada en package.json) que usan funciones privadas; si se actualiza,
// hay que revisarlos. Medidos en docs/revisiones/datos-10-fluidez.md.
// 1. En escritorio dibuja un cuarto de pantalla fuera de la vista hacia cada lado, en vez de una pantalla entera
//    (nueve pantallas de pilas en el DOM). En el celular markercluster ya no agrega margen.
// 2. Durante el arrastre completa las pilas cada 150 ms, en vez de esperar a soltar: con poco margen, un arrastre
//    largo dejaba el mapa vacío hasta soltar. En el celular arregla lo mismo, que ya pasaba.
const MARGEN_ESCRITORIO = 0.25;
const COMPLETAR_CADA_MS = 150;
type PilasInternas = {
  _getExpandedVisibleBounds(): Leaflet.LatLngBounds;
  _checkBoundsMaxLat(b: Leaflet.LatLngBounds): Leaflet.LatLngBounds;
  _moveEnd(): void;
  _mapBoundsInfinite: Leaflet.LatLngBounds;
  _inZoomAnimation: number;
  _map: Leaflet.Map | null;
  options: Leaflet.MarkerClusterGroupOptions;
};
const internas = pilas as unknown as PilasInternas;
internas._getExpandedVisibleBounds = function (this: PilasInternas) {
  if (!this.options.removeOutsideVisibleBounds || !this._map) return this._mapBoundsInfinite;
  return this._checkBoundsMaxLat(this._map.getBounds().pad(L.Browser.mobile ? 0 : MARGEN_ESCRITORIO));
};
// Solo entre el inicio de un arrastre y el fin de su movimiento (la inercia incluida), y nunca durante un zoom: en un
// zoom markercluster cambia de nivel y _moveEnd mezclaría el nivel guardado con el del mapa (revisión Codex 10).
let arrastrando = false;
let enZoom = false;
let ultimoCompletado = 0;
function completarDuranteArrastre(): void {
  if (!arrastrando || enZoom || internas._inZoomAnimation || !internas._map) return;
  const ahora = performance.now();
  if (ahora - ultimoCompletado < COMPLETAR_CADA_MS) return;
  ultimoCompletado = ahora;
  internas._moveEnd();
}

const marcadores = new Map<string, MarcadorPunto>();

function iconoPin(p: Punto): Leaflet.DivIcon {
  const clases = ['lamina', 'lamina--mini'];
  if (estado.encontrados.has(p.id)) clases.push('es-pegada');
  if (p.sinVerificar) clases.push('es-dudosa');
  return L.divIcon({
    className: `pin${estado.punto === p.id ? ' es-elegido' : ''}`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `<span class="${clases.join(' ')}" data-zona="${p.zona}" style="--giro:${giro(p)}">${glifo(p.cat)}${marcaDudosa(p)}</span>`,
  });
}

function marcador(p: Punto): MarcadorPunto {
  const hay = marcadores.get(p.id);
  if (hay) return hay;
  const opciones = { icon: iconoPin(p), keyboard: true, riseOnHover: true, puntoId: p.id };
  const m = L.marker(p.latlng, opciones) as MarcadorPunto;
  m.on('add', () => m.getElement()?.setAttribute('aria-label', etiquetaPunto(p)));
  m.on('click', () => elegir(p.id));
  marcadores.set(p.id, m);
  return m;
}

const enPilas = new Set<string>();
let pinSuelto: string | null = null;

export function actualizarPin(p: Punto, { pegando = false } = {}): void {
  const m = marcadores.get(p.id);
  if (!m) return;
  m.setIcon(iconoPin(p));
  m.getElement()?.setAttribute('aria-label', etiquetaPunto(p));
  m.setZIndexOffset(estado.punto === p.id ? 1000 : 0);
  m.unbindTooltip();
  if (estado.punto === p.id && mapa.hasLayer(m)) {
    const prefijo = esMarcable(p) ? `${dos(p.numero)} · ` : '';
    m.bindTooltip(`${prefijo}${esc(p.nombre)}`, {
      permanent: true,
      direction: 'top',
      offset: [0, -20],
      className: 'pin-etiqueta',
    }).openTooltip();
  }
  if (enPilas.has(p.id)) pilas.refreshClusters(m);
  if (pegando) animar(m.getElement()?.querySelector('.lamina'), 'pegando');
}

const visibleEnMapa = (p: Punto): boolean =>
  aLaVista(p) &&
  !estado.ocultos.has(catPorId(p.cat).grupo) &&
  (!estado.seccion || p.cat === estado.seccion) &&
  p.id !== estado.punto;

// markercluster agrega los pines en tandas (chunkedLoading) y sigue en un setTimeout. Si un filtro cambia mientras
// tanto, removeLayers no encuentra los pines de la tanda que falta y esa tanda los agregaría igual. Por eso las
// sincronizaciones no se cruzan: la que llega durante una tanda se repite al terminarla (revisión Codex 10, N3).
let tandaEnCurso = false;
let resincronizar = false;

export function sincronizarMarcadores(): void {
  if (tandaEnCurso) {
    resincronizar = true;
    return;
  }
  if (pinSuelto && pinSuelto !== estado.punto) {
    const m = marcadores.get(pinSuelto);
    m?.unbindTooltip();
    m?.remove();
    pinSuelto = null;
  }
  const agregar: MarcadorPunto[] = [];
  const quitar: MarcadorPunto[] = [];
  for (const p of D.puntos) {
    const debe = visibleEnMapa(p);
    if (debe && !enPilas.has(p.id)) {
      agregar.push(marcador(p));
      enPilas.add(p.id);
    }
    if (!debe && enPilas.has(p.id)) {
      const m = marcadores.get(p.id);
      if (m) quitar.push(m);
      enPilas.delete(p.id);
    }
  }
  if (quitar.length) pilas.removeLayers(quitar);
  if (agregar.length) {
    // Fuera del mapa markercluster no procesa tandas ni avisa el final: ahí no hay nada que esperar.
    tandaEnCurso = mapa.hasLayer(pilas);
    pilas.addLayers(agregar);
  }
  if (estado.punto && pinSuelto !== estado.punto && !tapado(punto(estado.punto))) {
    marcador(punto(estado.punto)).addTo(mapa);
    pinSuelto = estado.punto;
    // Si esta sincronización llegó tarde (esperó una tanda), elegir() ya no está: la etiqueta permanente y el
    // aspecto de elegido se ponen aquí (revisión Codex 10, N7).
    actualizarPin(punto(estado.punto));
  }
}

export function instalarPines(): void {
  mapa.addLayer(pilas);
  mapa.on({
    dragstart: () => (arrastrando = true),
    moveend: () => (arrastrando = false),
    zoomstart: () => (enZoom = true),
    zoomend: () => (enZoom = false),
    move: completarDuranteArrastre,
  });
  pilas.on('clusterclick', (ev) => {
    const pila = (ev as Leaflet.LeafletEvent & { layer: Leaflet.MarkerCluster }).layer;
    const tapa = alturaTapada();
    const destino = mapa.getBoundsZoom(pila.getBounds(), false, L.point(80, 80 + tapa));
    const tope = mapa.getMaxZoom();
    if (mapa.getZoom() >= tope || destino <= mapa.getZoom()) {
      pila.spiderfy();
    } else {
      mapa.fitBounds(pila.getBounds(), {
        paddingTopLeft: [40, 40],
        paddingBottomRight: [40, 40 + tapa],
        maxZoom: tope,
        animate: !movimientoReducido.matches,
      });
    }
  });
}
