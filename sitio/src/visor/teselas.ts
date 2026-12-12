// Teselas: el mapa oficial de Rockstar en las teselas "day" de gtadb.org (CC BY 4.0 para su trabajo), agrupadas
// de a 4 × 4 en imágenes de 1024 px y servidas desde Cloudflare bajo /v4/ con caché de un año (D-23, D-05).
// Cada imagen ocupa 1024 px en su zoom: en el zoom 6 es 2 px por metro, la resolución del original; en el 7 se
// amplía. inventario.json lista las imágenes que existen: las demás son mar y no se piden, así que una imagen que
// falla no se confunde con el mar (revisión Codex 07, punto 7).
//
// Rendimiento (LCP en el teléfono, 10 dic 2026): el inventario va dentro del JavaScript en vez de pedirse a
// Cloudflare, así las primeras teselas no esperan otra vuelta de red; las de la primera vista se piden con
// prioridad alta, y el nivel siguiente se anticipa solo después de que terminó de cargar lo que se ve.
import { alturaTapada } from './hoja';
import { icono } from './iconos';
import { L, type Leaflet } from './leaflet';
import { limites, mapa } from './mapa';
import { $, esc } from './util';

import inventarioV4 from '../datos/inventario-teselas-v4.json';
import { BASE_TESELAS, leerInventario } from './teselas-base';
const URL_TESELAS = `${BASE_TESELAS}{z}/{x}/{y}.webp`;
const inventario = leerInventario(inventarioV4);
const hayImagen = (z: number, x: number, y: number): boolean => inventario.has(`${z}/${x}/${y}`);
/** Hasta que termina de cargar la primera vista, sus teselas son lo más grande de la página (el LCP). */
let primeraVista = true;
// Una imagen que no cargó se ve rayada en gris: nunca como mar ni como terreno vacío.
const IMAGEN_FALLIDA = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#8C9399"/><path d="M-16 16L16-16M0 64L64 0M48 80L80 48" stroke="#A9AFB4" stroke-width="12"/></svg>')}`;

// Partes privadas de Leaflet 1.9 que usa el visor.
type CapaInterna = Leaflet.TileLayer & {
  _isValidTile(coords: Leaflet.Coords): boolean;
  _tileOnLoad(done: Leaflet.DoneCallback, tile: HTMLImageElement): void;
  _tileOnError(done: Leaflet.DoneCallback, tile: HTMLImageElement, e: Error): void;
  _tiles: Record<string, { el: HTMLImageElement } | undefined>;
  _tileCoordsToKey(coords: Leaflet.Coords): string;
};
const validaEnLeaflet = (L.TileLayer.prototype as unknown as CapaInterna)._isValidTile;

const CapaTeselas = L.TileLayer.extend({
  _isValidTile(this: CapaInterna, coords: Leaflet.Coords) {
    return hayImagen(coords.z, coords.x, coords.y) && validaEnLeaflet.call(this, coords);
  },
  // Igual que createTile de Leaflet 1.9.4, más la prioridad: Chromium pide las imágenes con prioridad baja y las
  // de la primera vista competían con el JavaScript y los puntos. La prioridad tiene que ir antes de `src`.
  createTile(this: CapaInterna, coords: Leaflet.Coords, done: Leaflet.DoneCallback) {
    const tile = document.createElement('img');
    L.DomEvent.on(tile, 'load', L.Util.bind(this._tileOnLoad, this, done, tile));
    L.DomEvent.on(tile, 'error', L.Util.bind(this._tileOnError, this, done, tile));
    tile.alt = ''; // decorativa: los lectores de pantalla la saltan
    if (primeraVista) tile.fetchPriority = 'high';
    tile.src = this.getTileUrl(coords);
    return tile;
  },
}) as unknown as new (url: string, opciones: Leaflet.TileLayerOptions) => Leaflet.TileLayer;
const teselas = new CapaTeselas(URL_TESELAS, {
  tileSize: 1024,
  minZoom: 0,
  maxNativeZoom: 6,
  maxZoom: 7,
  bounds: limites,
  noWrap: true,
  // En el celular Leaflet espera a que sueltes el dedo para pedir teselas; aquí las pide mientras arrastras.
  updateWhenIdle: false,
  // Durante un pellizco no pide los niveles intermedios: bajar imágenes que nadie alcanza a ver le quita la red
  // a las del nivel donde termina el gesto.
  updateWhenZooming: false,
  // Un solo anillo fuera de la vista: con imágenes de 1024 px (unos 4 MB cada una ya decodificada), cada anillo
  // extra es mucho mapa y mucha memoria en un teléfono.
  keepBuffer: 1,
  errorTileUrl: IMAGEN_FALLIDA,
  attribution: 'Mapa: gtadb.org · <a href="#acerca" data-abre="acerca">fuentes y créditos</a>',
}) as CapaInterna;

// Vuelve a pedir todas las teselas. No usa teselas.redraw(): en Leaflet 1.9 no redondea un zoom fraccionario
// (1,5) y pide un nivel que no existe. Quitar y volver a agregar la capa pasa por el camino que sí redondea.
function recargarTeselas(): void {
  if (mapa.hasLayer(teselas)) mapa.removeLayer(teselas);
  teselas.addTo(mapa);
}

const estadoMapa = $('#mapa-estado');
let teselasCargadas = 0;
const fallidas = new Map<string, number>(); // "z/x/y" → intentos fallidos de esa imagen
const claveDe = (c: Leaflet.Coords): string => `${c.z}/${c.x}/${c.y}`;
const REINTENTOS = 2;
const quedanFallidas = (): boolean => [...fallidas.values()].some((n) => n > REINTENTOS);

// Qué respondió el servidor por la imagen que falló: con eso se sabe si es la red, un archivo que falta o un bloqueo.
async function diagnosticar(clave: string): Promise<string> {
  try {
    const r = await fetch(`${BASE_TESELAS}${clave}.webp`, { cache: 'no-store' });
    return `imagen ${clave}: HTTP ${r.status}`;
  } catch {
    return `imagen ${clave}: sin respuesta`;
  }
}
// El aviso de falla es una línea chica bajo los créditos, no un cartel en medio del mapa: lo que sí cargó se sigue
// viendo y tocando, y las imágenes que faltan quedan rayadas en gris (no se confunden con terreno).
function avisarFalla(mensaje: string, detalle = ''): void {
  estadoMapa.hidden = false;
  estadoMapa.classList.add('es-falla');
  // El detalle (qué respondió el servidor) queda en el título: sirve para un reporte sin alargar la línea.
  estadoMapa.innerHTML = `<span title="${esc(detalle)}">${mensaje}</span>
    <button class="boton boton-secundario" type="button" id="reintentar">${icono('arrow-clockwise')} Reintentar</button>`;
  $('#reintentar').addEventListener('click', () => {
    estadoMapa.classList.remove('es-falla');
    estadoMapa.innerHTML = '<span>Desplegando el mapa</span>';
    fallidas.clear();
    ponerTeselas();
    setTimeout(revisarCarga, 8000);
  });
}
function revisarCarga(): void {
  if (teselasCargadas > 0 || quedanFallidas()) return;
  avisarFalla('No cargó el mapa.');
}
function ponerTeselas(): void {
  recargarTeselas();
}

// Con el mapa quieto, baja en silencio las teselas del nivel siguiente para lo que se ve. Al acercar, el
// mapa nítido ya está en el teléfono (se guarda un año, D-05) y no queda un rato borroso esperando la red.
// Un nivel: con imágenes de 1024 px, la parte visible del nivel siguiente son 2 a 4 imágenes (~60 KB cada una).
// No se hace con el ahorro de datos activado.
const yaPedidas = new Set<string>();
let anticipo: ReturnType<typeof setTimeout> | undefined;
type Conexion = { saveData?: boolean; effectiveType?: string };
function anticiparTeselas(): void {
  clearTimeout(anticipo);
  // Antes de que termine la primera vista, anticipar le quitaría la red a lo que se ve. Con red lenta, tampoco.
  if (primeraVista) return;
  const conexion = (navigator as Navigator & { connection?: Conexion }).connection;
  if (conexion?.saveData || /(^|-)2g|3g/.test(conexion?.effectiveType ?? '')) return;
  anticipo = setTimeout(() => {
    const tope = teselas.options.maxNativeZoom ?? 6;
    const actual = Math.round(mapa.getZoom());
    const niveles = [actual + 1].filter((n) => n <= tope);
    // Solo la parte del mapa que no tapa la hoja: es la que vas a acercar.
    const tam0 = mapa.getSize();
    const vista = L.latLngBounds(
      mapa.containerPointToLatLng([0, 0]),
      mapa.containerPointToLatLng([tam0.x, tam0.y - alturaTapada()]),
    );
    const tam = teselas.getTileSize();
    for (const n of niveles) {
      const a = mapa.project(vista.getNorthWest(), n).unscaleBy(tam).floor();
      const b = mapa.project(vista.getSouthEast(), n).unscaleBy(tam).floor();
      for (let x = a.x; x <= b.x; x++) {
        for (let y = a.y; y <= b.y; y++) {
          const coords = L.point(x, y) as Leaflet.Coords;
          coords.z = n;
          if (!teselas._isValidTile(coords)) continue; // fuera del mapa o mar: no existe
          // getTileUrl usaría el nivel que se ve ahora, no el de coords.
          const url = L.Util.template(URL_TESELAS, { x, y, z: n });
          if (yaPedidas.has(url)) continue;
          yaPedidas.add(url);
          const img = new Image();
          img.decoding = 'async';
          img.src = url;
        }
      }
    }
  }, 400);
}

export function instalarTeselas(): void {
  teselas.on('tileload', (ev) => {
    const { tile, coords } = ev as Leaflet.TileEvent;
    teselasCargadas += 1;
    if (tile.src.startsWith('data:')) return; // es la imagen rayada de una falla, no la del mapa
    fallidas.delete(claveDe(coords));
    if (!quedanFallidas()) estadoMapa.hidden = true;
  });
  teselas.on('tileerror', (ev) => {
    const { tile, coords } = ev as Leaflet.TileErrorEvent;
    // Leaflet avisa el error antes de mirar si la imagen sigue en el mapa. Una imagen que ya se quitó (el mapa se
    // reacomodó mientras bajaba) no cuenta: en WebKit, cancelarla puede llegar como error.
    const vigente = teselas._tiles[teselas._tileCoordsToKey(coords)];
    if (!vigente || vigente.el !== tile) return;
    const clave = claveDe(coords);
    const intentos = (fallidas.get(clave) ?? 0) + 1;
    fallidas.set(clave, intentos);
    // Una falla momentánea de la red móvil se arregla sola: se reintenta antes de avisar.
    if (intentos <= REINTENTOS) {
      setTimeout(() => {
        if (tile.isConnected) tile.src = L.Util.template(URL_TESELAS, coords);
      }, intentos * 1500);
      return;
    }
    void diagnosticar(clave).then((detalle) => {
      if ((fallidas.get(clave) ?? 0) > REINTENTOS) avisarFalla('Falta una parte del mapa.', detalle);
    });
  });
  // 'load' de la capa: cargaron todas las teselas a la vista. Desde ahí se piden con la prioridad normal y se
  // anticipa el nivel siguiente.
  teselas.once('load', () => {
    primeraVista = false;
    anticiparTeselas();
  });
  ponerTeselas();
  setTimeout(revisarCarga, 10000);
  mapa.on('moveend', anticiparTeselas);
  mapa.on('movestart', () => clearTimeout(anticipo));
}
