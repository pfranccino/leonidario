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
  showCoverageOnHover: false,
  zoomToBoundsOnClick: false,
  spiderfyOnMaxZoom: false,
  animate: !movimientoReducido.matches,
  // Lejos se agrupa más para que el mapa no se llene de pilas; cerca, menos para ver cada lámina.
  // Ningún radio baja de 48 px: así dos pilas no se enciman y cada una conserva su área táctil de 44 px.
  maxClusterRadius: (z: number) => (z >= zoomComo(4) ? 48 : z >= zoomComo(3) ? 52 : z >= zoomComo(2) ? 72 : 96),
  spiderLegPolylineOptions: { weight: 1.5, color: '#14181C', opacity: 0.6 },
  iconCreateFunction: iconoPila,
});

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

export function sincronizarMarcadores(): void {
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
  if (agregar.length) pilas.addLayers(agregar);
  if (estado.punto && pinSuelto !== estado.punto && !tapado(punto(estado.punto))) {
    marcador(punto(estado.punto)).addTo(mapa);
    pinSuelto = estado.punto;
  }
}

export function instalarPines(): void {
  mapa.addLayer(pilas);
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
