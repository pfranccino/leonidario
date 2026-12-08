import { UI, CATEGORIA, GRUPO } from './iconos.js';

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icono = (n) => `<svg class="ico" viewBox="0 0 256 256" aria-hidden="true" focusable="false">${UI[n]}</svg>`;
// Los glifos se dibujan una sola vez en la página y cada pin los referencia con <use>. Si cada pin trajera
// su trazado completo (hasta 5 KB), el navegador volvería a leerlo en cada pin, cada vez que cambia el zoom.
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">${
  Object.entries(CATEGORIA).map(([id, d]) => `<symbol id="glifo-c-${id}" viewBox="0 0 512 512"><path d="${d}"/></symbol>`).join('')
}${Object.entries(GRUPO).map(([id, d]) => `<symbol id="glifo-g-${id}" viewBox="0 0 512 512"><path d="${d}"/></symbol>`).join('')}</svg>`);
const glifo = (c) => `<svg class="glifo" aria-hidden="true" focusable="false"><use href="#glifo-c-${c}"/></svg>`;
const glifoGrupo = (g) => `<svg class="glifo" aria-hidden="true" focusable="false"><use href="#glifo-g-${g}"/></svg>`;
const dos = (n) => String(n).padStart(2, '0');
const numero = new Intl.NumberFormat('es');
const cifra = (n) => numero.format(n);
const normalizar = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
// Cada lámina pegada queda torcida a su manera, siempre igual para el mismo número.
const GIROS = [-2.2, 1.6, -1.1, 2.4, -1.7, 0.9];
const giro = (p) => `${GIROS[p.numero % GIROS.length]}deg`;
const marcaDudosa = (p) => (p.sinVerificar ? `<span class="marca-dudosa" aria-hidden="true">${icono('question')}</span>` : '');
const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
// Página al lado del mapa: en escritorio y con el celular acostado, donde una hoja inferior taparía todo el mapa.
const escritorio = matchMedia('(min-width: 960px), (orientation: landscape) and (max-height: 600px) and (min-width: 600px)');
const POR_TANDA = 48; // casilleros que se dibujan de una vez en una categoría grande

document.querySelectorAll('[data-icono]').forEach((el) => { el.outerHTML = icono(el.dataset.icono); });

const album = $('#album');
const pagina = $('#pagina');
const vista = $('#vista');
const indiceEl = $('#indice');
const vacio = $('#vacio');
const ficha = $('#ficha');
const toast = $('#toast');

/* Datos */

let ZONAS = [];
let GRUPOS = [];
let CATEGORIAS = [];
let FUENTES = [];
let POLIGONOS = [];
let ALIAS = {};
let PUNTOS = [];
const porId = new Map();
const porZonaCat = new Map(); // "zona|categoría" -> puntos ordenados por número
const zonaPorId = (id) => ZONAS.find((z) => z.id === id);
const catPorId = (id) => CATEGORIAS.find((c) => c.id === id);
const grupoPorId = (id) => GRUPOS.find((g) => g.id === id);
const esMarcable = (p) => grupoPorId(catPorId(p.cat).grupo).marcable;
// Lo que menciona misiones o la historia se ve solo si la persona lo pide (interruptor "Misiones").
const aLaVista = (p) => estado.misiones || !p.mision;
// Un punto de misión abierto por enlace o búsqueda queda boca abajo hasta que la persona decide verlo.
const tapado = (p) => p.mision && !estado.misiones && !estado.revelados.has(p.id);
const todosDe = (zona, cat) => porZonaCat.get(`${zona}|${cat}`) || [];
const puntosDe = (zona, cat) => todosDe(zona, cat).filter(aLaVista);
// Un id viejo (un lugar que se unió con otro) lleva al punto que quedó.
const resolver = (id) => (Object.hasOwn(ALIAS, id) ? ALIAS[id] : id);
// Solo enlaces https: los datos de terceros nunca pueden meter otro protocolo en un href.
const enlaceSeguro = (url) => (/^https:\/\//.test(url || '') ? esc(url) : '#');

function prepararDatos(d) {
  ZONAS = d.zonas;
  GRUPOS = d.grupos;
  CATEGORIAS = d.categorias;
  FUENTES = d.fuentes;
  POLIGONOS = d.poligonos;
  ALIAS = d.alias || {};
  PUNTOS = d.puntos.map(([id, c, z, n, lat, lng, nombre, t, x, area, f, marcas, real, corto]) => ({
    id,
    cat: CATEGORIAS[c].id,
    zona: ZONAS[z].id,
    numero: n,
    latlng: [lat, lng],
    nombre,
    // En la lámina va el nombre sin el tipo repetido; si el nombre es genérico, el sector (o nada).
    // Sin nombre corto (se repetía en la categoría), la lámina muestra el nombre completo: es lo que permite reconocerla.
    corto: corto === -1 || !corto ? nombre : corto,
    tipo: t >= 0 ? d.tipos[t] : null,
    texto: x >= 0 ? d.textos[x] : '',
    area,
    fuente: FUENTES[f],
    sinVerificar: (marcas & 1) === 1,
    mision: (marcas & 2) === 2,
    real,
  }));
  for (const p of PUNTOS) {
    porId.set(p.id, p);
    const clave = `${p.zona}|${p.cat}`;
    if (!porZonaCat.has(clave)) porZonaCat.set(clave, []);
    porZonaCat.get(clave).push(p);
  }
}

/* Estado */

const CLAVE_PROGRESO = 'leonidario:encontrados';
// Ids guardados que hoy no están en los datos. No se cuentan, pero tampoco se borran:
// si el punto vuelve en una actualización, el progreso sigue ahí.
let progresoSinPunto = [];

// El progreso guardado nunca se pisa sin que la persona lo sepa.
// modo 'normal': se lee y se escribe. 'sin-acceso': el navegador no deja leer, así que tampoco
// se escribe (se borraría lo que no pudimos ver). 'protegido': lo guardado no se puede leer ni
// copiar, y queda intacto hasta que la persona elige empezar de cero.
const almacen = { modo: 'normal', fallo: false, pendiente: false, respaldo: false, confirmarCero: null };

function leerGuardado() {
  let texto;
  try { texto = localStorage.getItem(CLAVE_PROGRESO); } catch (e) { return { motivo: 'sin-acceso' }; }
  if (texto === null) return { ids: [] };
  let valor;
  try { valor = JSON.parse(texto); } catch (e) { return { motivo: 'ilegible', texto }; }
  if (!Array.isArray(valor) || !valor.every((id) => typeof id === 'string')) return { motivo: 'ilegible', texto };
  return { ids: valor };
}

// Suma ids al progreso en memoria. Los que hoy no están en los datos se conservan aparte.
function repartir(ids, encontrados) {
  const nuevos = [];
  for (const id of ids) {
    const real = resolver(id);
    if (porId.has(real)) {
      if (!encontrados.has(real)) { encontrados.add(real); nuevos.push(real); }
    } else if (!progresoSinPunto.includes(id)) progresoSinPunto.push(id);
  }
  return nuevos;
}

// Copia el texto ilegible con otra clave antes de reemplazarlo. Devuelve si la copia quedó guardada.
function respaldarIlegible(texto) {
  try {
    localStorage.setItem(`${CLAVE_PROGRESO}:respaldo-${new Date().toISOString()}`, texto);
    return true;
  } catch (e) { return false; }
}

function cargarProgreso() {
  const encontrados = new Set();
  progresoSinPunto = [];
  const leido = leerGuardado();
  if (leido.ids) repartir(leido.ids, encontrados);
  else if (leido.motivo === 'sin-acceso') almacen.modo = 'sin-acceso';
  else if (respaldarIlegible(leido.texto)) almacen.respaldo = true;
  else almacen.modo = 'protegido';
  return encontrados;
}

function guardarProgreso() {
  if (almacen.modo !== 'normal') {
    almacen.pendiente = true;
  } else {
    try {
      localStorage.setItem(CLAVE_PROGRESO, JSON.stringify([...progresoSinPunto, ...estado.encontrados]));
      almacen.fallo = false;
      almacen.pendiente = false;
    } catch (e) {
      almacen.fallo = true;
      almacen.pendiente = true;
    }
  }
  pintarAvisoGuardado();
}

// Vuelve a intentar sin recargar, para no perder lo marcado en esta página.
function reintentarGuardado() {
  if (almacen.modo !== 'normal') {
    const leido = leerGuardado();
    if (leido.motivo === 'sin-acceso') return avisar('El navegador sigue sin dejarnos guardar.');
    if (leido.motivo === 'ilegible') {
      if (!respaldarIlegible(leido.texto)) return avisar('Todavía no pudimos hacer la copia. Tu progreso guardado sigue intacto.');
      almacen.respaldo = true;
    } else {
      // Ahora sí se puede leer: se une lo guardado con lo marcado en esta página.
      repartir(leido.ids, estado.encontrados).forEach((id) => actualizarPin(porId.get(id)));
    }
    almacen.modo = 'normal';
  }
  guardarProgreso();
  if (almacen.fallo) return avisar('Todavía no pudimos guardar. Tus cambios siguen en esta página.');
  renderPagina();
  avisar('Listo. Tu progreso quedó guardado.');
}

// Solo en modo protegido: reemplaza lo guardado que no se pudo leer. Pide un segundo toque.
function empezarDeCero(boton) {
  if (!almacen.confirmarCero) {
    boton.textContent = 'Toca otra vez para reemplazarlo';
    almacen.confirmarCero = setTimeout(() => { almacen.confirmarCero = null; pintarAvisoGuardado(); }, 5000);
    return;
  }
  clearTimeout(almacen.confirmarCero);
  almacen.confirmarCero = null;
  almacen.modo = 'normal';
  guardarProgreso();
  if (!almacen.fallo) avisar('Empezamos de cero. Lo que marques se guarda desde ahora.');
}

const avisoGuardado = $('#aviso-guardado');
function pintarAvisoGuardado() {
  let texto = '';
  let acciones = '';
  const reintentar = `<button class="boton boton-secundario" type="button" data-guardado="reintentar">${icono('arrow-clockwise')} Volver a intentar</button>`;
  if (almacen.modo === 'protegido') {
    texto = 'No pudimos leer tu progreso guardado ni hacer una copia, así que lo dejamos como estaba. Lo que marques ahora no se va a guardar.';
    acciones = `${reintentar}<button class="boton boton-secundario" type="button" data-guardado="cero">Empezar de cero</button>`;
  } else if (almacen.modo === 'sin-acceso') {
    texto = 'Este navegador no nos deja leer ni guardar tu progreso. Puedes marcar láminas, pero se pierden al recargar o cerrar la página.';
    acciones = reintentar;
  } else if (almacen.fallo) {
    texto = 'No pudimos guardar tu progreso en este navegador. Hay cambios sin guardar que pueden perderse al recargar o cerrar esta página.';
    acciones = reintentar;
  } else if (almacen.respaldo) {
    texto = 'No pudimos leer tu progreso guardado. Guardamos una copia del original y empezamos de cero.';
    acciones = '<button class="boton boton-secundario" type="button" data-guardado="entendido">Entendido</button>';
  }
  const estaba = !avisoGuardado.hidden;
  avisoGuardado.hidden = !texto;
  if (!texto) { avisoGuardado.innerHTML = ''; return; }
  avisoGuardado.innerHTML = `${icono('warning')}<p>${texto}</p><div class="aviso-guardado-acciones">${acciones}</div>`;
  // Si la hoja estaba casi cerrada, sube para que el aviso se vea.
  if (!estaba && estado.hoja === 'minima') ponerHoja('asomada');
}

avisoGuardado.addEventListener('click', (e) => {
  const boton = e.target.closest('[data-guardado]');
  if (!boton) return;
  const accion = boton.dataset.guardado;
  if (accion === 'reintentar') reintentarGuardado();
  else if (accion === 'cero') empezarDeCero(boton);
  else if (accion === 'entendido') { almacen.respaldo = false; pintarAvisoGuardado(); album.focus(); }
});

// Con cambios sin guardar, el navegador pregunta antes de recargar o cerrar.
addEventListener('beforeunload', (e) => {
  if (!almacen.pendiente) return;
  e.preventDefault();
  e.returnValue = '';
});

function leerPreferencia(clave) {
  try { return localStorage.getItem(clave); } catch (e) { return null; }
}

const estado = {
  zona: 'vice-city',
  punto: null,
  seccion: null, // categoría abierta en la página; el mapa muestra solo esa
  mostrar: POR_TANDA,
  ocultos: new Set(['lugares']), // grupos ocultos: los lugares no son láminas y abren en segundo plano
  misiones: leerPreferencia('leonidario:misiones') === 'visibles',
  encontrados: new Set(),
  revelados: new Set(), // misiones que la persona eligió ver una por una, solo en esta visita
  hoja: 'asomada',
};

/* Textos */

function frase(pegadas, total) {
  const faltan = total - pegadas;
  if (total === 0) return 'Página en blanco: no hay láminas aquí con estos filtros.';
  if (faltan === 0) return 'Página completa. Ni la policía te sigue el ritmo.';
  if (pegadas === 0) return `Página en blanco. Hay ${cifra(total)} láminas por encontrar.`;
  if (faltan === 1) return 'Te falta 1. No lo arruines ahora.';
  if (faltan <= 3) return `Te faltan ${faltan}. Ya casi, no lo arruines.`;
  if (faltan > 200) return `Te faltan ${cifra(faltan)}. Hay para rato.`;
  return `Te faltan ${cifra(faltan)}.`;
}

function etiquetaPunto(p) {
  const cat = catPorId(p.cat);
  const dudoso = p.sinVerificar ? ', sin verificar' : '';
  if (!esMarcable(p)) return `${p.nombre}. ${cat.nombre}${dudoso}.`;
  const pegada = estado.encontrados.has(p.id);
  return `${cat.nombre}, número ${dos(p.numero)}: ${p.nombre}. ${pegada ? 'Pegada' : 'Te falta'}${dudoso}.`;
}

// En un casillero el nombre accesible empieza con lo que se ve (número y nombre corto) y sigue con el detalle.
function etiquetaCasillero(p) {
  const cat = catPorId(p.cat);
  const visible = `${esMarcable(p) ? `${dos(p.numero)} ` : ''}${p.corto || p.nombre}`;
  const dudoso = p.sinVerificar ? ', sin verificar' : '';
  if (!esMarcable(p)) return `${visible}. ${cat.nombre}${dudoso}.`;
  return `${visible}. ${cat.nombre}, ${estado.encontrados.has(p.id) ? 'pegada' : 'te falta'}${dudoso}.`;
}

let temporizadorToast;
let accionToast = null;
// Un aviso con acción (Deshacer) no se va con el tiempo: queda hasta que la persona hace otra cosa,
// para que alcance a usarlo aunque estuviera mirando la tele.
function avisar(mensaje, { accion = null } = {}) {
  clearTimeout(temporizadorToast);
  accionToast = accion;
  toast.innerHTML = `<span>${esc(mensaje)}</span>${accion ? `<button class="aviso-toast-accion" type="button">${esc(accion.texto)}</button>` : ''}`;
  toast.classList.toggle('con-accion', Boolean(accion));
  toast.classList.add('visible');
  if (!accion) temporizadorToast = setTimeout(() => toast.classList.remove('visible'), 2600);
}
function cerrarToastConAccion() {
  if (!accionToast) return;
  accionToast = null;
  toast.classList.remove('visible', 'con-accion');
}
toast.addEventListener('click', (ev) => {
  if (!ev.target.closest('.aviso-toast-accion') || !accionToast) return;
  const { hacer } = accionToast;
  cerrarToastConAccion();
  hacer();
});
// Cualquier toque fuera del aviso cuenta como "otra cosa".
document.addEventListener('pointerdown', (ev) => { if (!toast.contains(ev.target)) cerrarToastConAccion(); }, true);

function animar(el, clase) {
  if (!el || movimientoReducido.matches) return;
  el.classList.remove(clase);
  void el.offsetWidth; // reinicia la animación si se repite
  el.classList.add(clase);
  el.addEventListener('animationend', () => el.classList.remove(clase), { once: true });
}

function cuentas(puntos) {
  const marcables = puntos.filter(esMarcable);
  return { total: marcables.length, pegadas: marcables.filter((p) => estado.encontrados.has(p.id)).length, todos: puntos.length };
}
const deZona = (zona) => CATEGORIAS.flatMap((c) => puntosDe(zona, c.id));

/* Mapa */

// El marco de los puntos: píxeles del zoom 3 del primer mapa base (el póster recortado), divididos por 8. Los
// datos guardan lat y lng en este marco (D-07), así que no cambia aunque cambie la imagen del mapa.
const ANCHO = 2611;
const ALTO = 3647;
const limites = L.latLngBounds([[-ALTO / 8, 0], [0, ANCHO / 8]]);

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
const zoomComo = (z) => z + DESFASE_ZOOM;

const mapa = L.map('mapa', {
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
// Los botones + y − acercan hacia el punto elegido, o hacia el centro de la parte visible del mapa.
// El control de Leaflet acerca hacia el centro del contenedor, que en el celular queda tapado por la hoja.
const ZoomHaciaLoVisible = L.Control.Zoom.extend({
  _zoomIn(ev) { if (!this._disabled && this._map.getZoom() < this._map.getMaxZoom()) zoomHaciaLoVisible(1, ev); },
  _zoomOut(ev) { if (!this._disabled && this._map.getZoom() > this._map.getMinZoom()) zoomHaciaLoVisible(-1, ev); },
});
new ZoomHaciaLoVisible({
  position: 'topright',
  zoomInText: icono('plus'),
  zoomOutText: icono('minus'),
  zoomInTitle: 'Acercar',
  zoomOutTitle: 'Alejar',
}).addTo(mapa);
// El zoom mínimo depende de la pantalla: alejado del todo, Leonida entera llena el ancho o el alto
// del mapa. Con un mínimo fijo en 0 quedaba chica, flotando en el mar.
function ajustarZoomMinimo() {
  const tam = mapa.getSize();
  if (!tam.x || !tam.y) return;
  const a = mapa.project(limites.getNorthWest(), 0);
  const b = mapa.project(limites.getSouthEast(), 0);
  const z = Math.log2(Math.min(tam.x / Math.abs(b.x - a.x), tam.y / Math.abs(b.y - a.y)));
  mapa.setMinZoom(Math.min(Math.max(0, z), zoomComo(2)));
}
ajustarZoomMinimo();
mapa.on('resize', ajustarZoomMinimo);
mapa.attributionControl.setPrefix(false);
mapa.attributionControl.setPosition('topleft');

// Teselas: el mapa oficial de Rockstar en las teselas "day" de gtadb.org (CC BY 4.0 para su trabajo), agrupadas
// de a 4 × 4 en imágenes de 1024 px y servidas desde Cloudflare bajo /v4/ con caché de un año (D-23, D-05).
// Cada imagen ocupa 1024 px en su zoom: en el zoom 6 es 2 px por metro, la resolución del original; en el 7 se
// amplía. inventario.json lista las imágenes que existen: las demás son mar y no se piden, así que una imagen que
// falla no se confunde con el mar (revisión Codex 07, punto 7).
const BASE_TESELAS = 'https://leonidario-teselas.paul-ayala023.workers.dev/v4/';
const URL_TESELAS = `${BASE_TESELAS}{z}/{x}/{y}.webp`;
let inventario = null; // Set de "z/x/y" con las imágenes que existen
const hayImagen = (z, x, y) => Boolean(inventario?.has(`${z}/${x}/${y}`));
// Una imagen que no cargó se ve rayada en gris: nunca como mar ni como terreno vacío.
const IMAGEN_FALLIDA = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#8C9399"/><path d="M-16 16L16-16M0 64L64 0M48 80L80 48" stroke="#A9AFB4" stroke-width="12"/></svg>')}`;

const CapaTeselas = L.TileLayer.extend({
  _isValidTile(coords) {
    return hayImagen(coords.z, coords.x, coords.y) && L.TileLayer.prototype._isValidTile.call(this, coords);
  },
});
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
});
// Vuelve a pedir todas las teselas. No usa teselas.redraw(): en Leaflet 1.9 no redondea un zoom fraccionario
// (1,5) y pide un nivel que no existe. Quitar y volver a agregar la capa pasa por el camino que sí redondea.
function recargarTeselas() {
  if (mapa.hasLayer(teselas)) mapa.removeLayer(teselas);
  teselas.addTo(mapa);
}

const estadoMapa = $('#mapa-estado');
let teselasCargadas = 0;
const fallidas = new Map(); // "z/x/y" → intentos fallidos de esa imagen
const claveDe = (c) => `${c.z}/${c.x}/${c.y}`;
const REINTENTOS = 2;
const quedanFallidas = () => [...fallidas.values()].some((n) => n > REINTENTOS);
teselas.on('tileload', (ev) => {
  teselasCargadas += 1;
  if (ev.tile.src.startsWith('data:')) return; // es la imagen rayada de una falla, no la del mapa
  fallidas.delete(claveDe(ev.coords));
  if (!quedanFallidas()) estadoMapa.hidden = true;
});
teselas.on('tileerror', (ev) => {
  // Leaflet avisa el error antes de mirar si la imagen sigue en el mapa. Una imagen que ya se quitó (el mapa se
  // reacomodó mientras bajaba) no cuenta: en WebKit, cancelarla puede llegar como error.
  const vigente = teselas._tiles[teselas._tileCoordsToKey(ev.coords)];
  if (!vigente || vigente.el !== ev.tile) return;
  const clave = claveDe(ev.coords);
  const intentos = (fallidas.get(clave) || 0) + 1;
  fallidas.set(clave, intentos);
  // Una falla momentánea de la red móvil se arregla sola: se reintenta antes de avisar.
  if (intentos <= REINTENTOS) {
    setTimeout(() => {
      if (ev.tile.isConnected) ev.tile.src = L.Util.template(URL_TESELAS, ev.coords);
    }, intentos * 1500);
    return;
  }
  diagnosticar(clave).then((detalle) => {
    if (fallidas.get(clave) > REINTENTOS) avisarFalla(`No pudimos cargar una parte del mapa: se ve rayada. Revisa tu conexión. <small>(${detalle})</small>`);
  });
});
// Qué respondió el servidor por la imagen que falló: con eso se sabe si es la red, un archivo que falta o un bloqueo.
async function diagnosticar(clave) {
  try {
    const r = await fetch(`${BASE_TESELAS}${clave}.webp`, { cache: 'no-store' });
    return `imagen ${clave}: HTTP ${r.status}`;
  } catch (e) {
    return `imagen ${clave}: sin respuesta`;
  }
}
function avisarFalla(mensaje) {
  estadoMapa.hidden = false;
  estadoMapa.innerHTML = `<span>${mensaje}</span>
    <button class="boton boton-secundario" type="button" id="reintentar">${icono('arrow-clockwise')} Reintentar</button>`;
  $('#reintentar').addEventListener('click', () => {
    estadoMapa.innerHTML = '<span>Desplegando el mapa</span>';
    fallidas.clear();
    ponerTeselas();
    setTimeout(revisarCarga, 8000);
  });
}
function revisarCarga() {
  if (teselasCargadas > 0 || quedanFallidas()) return;
  avisarFalla('No pudimos cargar el mapa. Revisa tu conexión.');
}
async function cargarInventario() {
  const r = await fetch(`${BASE_TESELAS}inventario.json`);
  if (!r.ok) throw new Error(String(r.status));
  const { niveles } = await r.json();
  const todas = new Set();
  for (const [z, columnas] of Object.entries(niveles)) {
    for (const [x, filas] of Object.entries(columnas)) for (const y of filas) todas.add(`${z}/${x}/${y}`);
  }
  inventario = todas;
}
// Sin inventario no se sabe qué es mar: la capa se agrega cuando llega.
function ponerTeselas() {
  if (inventario) { recargarTeselas(); return; }
  cargarInventario().then(recargarTeselas).catch(() => avisarFalla('No pudimos cargar el mapa. Revisa tu conexión.'));
}
ponerTeselas();
setTimeout(revisarCarga, 10000);

// Con el mapa quieto, baja en silencio las teselas del nivel siguiente para lo que se ve. Al acercar, el
// mapa nítido ya está en el teléfono (se guarda un año, D-05) y no queda un rato borroso esperando la red.
// Un nivel: con imágenes de 1024 px, la parte visible del nivel siguiente son 2 a 4 imágenes (~60 KB cada una).
// No se hace con el ahorro de datos activado.
const yaPedidas = new Set();
let anticipo = null;
function anticiparTeselas() {
  clearTimeout(anticipo);
  if (navigator.connection?.saveData) return;
  anticipo = setTimeout(() => {
    const z = mapa.getZoom();
    const tope = teselas.options.maxNativeZoom;
    const actual = Math.round(z);
    const niveles = [actual + 1].filter((n) => n <= tope);
    // Solo la parte del mapa que no tapa la hoja: es la que vas a acercar.
    const tam0 = mapa.getSize();
    const vista = L.latLngBounds(mapa.containerPointToLatLng([0, 0]), mapa.containerPointToLatLng([tam0.x, tam0.y - alturaTapada()]));
    const tam = teselas.getTileSize();
    for (const n of niveles) {
      const a = mapa.project(vista.getNorthWest(), n).unscaleBy(tam).floor();
      const b = mapa.project(vista.getSouthEast(), n).unscaleBy(tam).floor();
      for (let x = a.x; x <= b.x; x++) {
        for (let y = a.y; y <= b.y; y++) {
          const coords = L.point(x, y);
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
mapa.on('moveend', anticiparTeselas);
mapa.on('movestart', () => clearTimeout(anticipo));

/* Pines y pilas */

// Las láminas cercanas se apilan; al acercarte la pila se reparte. El punto elegido queda fuera de la pila.
const pilas = L.markerClusterGroup({
  chunkedLoading: true,
  showCoverageOnHover: false,
  zoomToBoundsOnClick: false,
  spiderfyOnMaxZoom: false,
  animate: !movimientoReducido.matches,
  // Lejos se agrupa más para que el mapa no se llene de pilas; cerca, menos para ver cada lámina.
  // Ningún radio baja de 48 px: así dos pilas no se enciman y cada una conserva su área táctil de 44 px.
  maxClusterRadius: (z) => (z >= zoomComo(4) ? 48 : z >= zoomComo(3) ? 52 : z >= zoomComo(2) ? 72 : 96),
  spiderLegPolylineOptions: { weight: 1.5, color: '#14181C', opacity: 0.6 },
  iconCreateFunction: iconoPila,
});
mapa.addLayer(pilas);

function iconoPila(pila) {
  const hijos = pila.getAllChildMarkers();
  const n = hijos.length;
  const votos = {};
  let marcables = 0;
  let pegadas = 0;
  for (const m of hijos) {
    const p = porId.get(m.options.puntoId);
    votos[p.zona] = (votos[p.zona] || 0) + 1;
    if (esMarcable(p)) {
      marcables += 1;
      if (estado.encontrados.has(p.id)) pegadas += 1;
    }
  }
  const zona = Object.keys(votos).reduce((a, b) => (votos[b] > votos[a] ? b : a));
  const completa = marcables > 0 && pegadas === marcables;
  const tam = n < 10 ? 32 : n < 100 ? 38 : n < 1000 ? 44 : 50;
  return L.divIcon({
    className: 'pila-pin',
    iconSize: [Math.max(44, tam + 10), Math.max(44, tam + 10)], // área táctil de 44 px como mínimo
    // Un montón de láminas, no una lámina: el número va en texto normal (cuántos puntos hay) y la franja de
    // abajo muestra cuánto de ese montón ya está pegado, en el color de la zona.
    html: `<span class="pila${completa ? ' es-completa' : ''}" data-zona="${zona}" style="--tam:${tam}px;--avance:${marcables ? pegadas / marcables : 0}">${cifra(n)}<span class="pila-avance" aria-hidden="true"></span><span class="visualmente-oculto"> puntos juntos${marcables ? `, ${pegadas} de ${marcables} láminas pegadas` : ''}. Acercar</span></span>`,
  });
}

pilas.on('clusterclick', (ev) => {
  const pila = ev.layer;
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

const marcadores = new Map();

function iconoPin(p) {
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

function marcador(p) {
  let m = marcadores.get(p.id);
  if (m) return m;
  m = L.marker(p.latlng, { icon: iconoPin(p), keyboard: true, riseOnHover: true, puntoId: p.id });
  m.on('add', () => m.getElement()?.setAttribute('aria-label', etiquetaPunto(p)));
  m.on('click', () => elegir(p.id));
  marcadores.set(p.id, m);
  return m;
}

function actualizarPin(p, { pegando = false } = {}) {
  const m = marcadores.get(p.id);
  if (!m) return;
  m.setIcon(iconoPin(p));
  m.getElement()?.setAttribute('aria-label', etiquetaPunto(p));
  m.setZIndexOffset(estado.punto === p.id ? 1000 : 0);
  m.unbindTooltip();
  if (estado.punto === p.id && mapa.hasLayer(m)) {
    const prefijo = esMarcable(p) ? `${dos(p.numero)} · ` : '';
    m.bindTooltip(`${prefijo}${esc(p.nombre)}`, {
      permanent: true, direction: 'top', offset: [0, -20], className: 'pin-etiqueta',
    }).openTooltip();
  }
  if (enPilas.has(p.id)) pilas.refreshClusters(m);
  if (pegando) animar(m.getElement()?.querySelector('.lamina'), 'pegando');
}

const visibleEnMapa = (p) => aLaVista(p) && !estado.ocultos.has(catPorId(p.cat).grupo)
  && (!estado.seccion || p.cat === estado.seccion)
  && p.id !== estado.punto;

const enPilas = new Set();
let pinSuelto = null;
function sincronizarMarcadores() {
  if (pinSuelto && pinSuelto !== estado.punto) {
    const m = marcadores.get(pinSuelto);
    m.unbindTooltip();
    m.remove();
    pinSuelto = null;
  }
  const agregar = [];
  const quitar = [];
  for (const p of PUNTOS) {
    const debe = visibleEnMapa(p);
    if (debe && !enPilas.has(p.id)) { agregar.push(marcador(p)); enPilas.add(p.id); }
    if (!debe && enPilas.has(p.id)) { quitar.push(marcadores.get(p.id)); enPilas.delete(p.id); }
  }
  if (quitar.length) pilas.removeLayers(quitar);
  if (agregar.length) pilas.addLayers(agregar);
  if (estado.punto && pinSuelto !== estado.punto && !tapado(porId.get(estado.punto))) {
    marcador(porId.get(estado.punto)).addTo(mapa);
    pinSuelto = estado.punto;
  }
}

// Alto visible de la hoja según su estado de destino, no el de la animación en curso.
function alturaTapada() {
  return escritorio.matches ? 0 : alturasHoja()[estado.hoja];
}

let vueloEnCurso = false;
// Deja el punto en el centro de la parte visible del mapa. "rapido" usa la animación de zoom de Leaflet en vez de un vuelo.
function volarA(latlng, zoom, { rapido = false } = {}) {
  const tapa = alturaTapada();
  const destino = mapa.unproject(mapa.project(latlng, zoom).add([0, tapa / 2]), zoom);
  vueloEnCurso = true;
  const terminar = () => { vueloEnCurso = false; };
  if (movimientoReducido.matches) {
    mapa.setView(destino, zoom, { animate: false });
  } else if (rapido) {
    mapa.setView(destino, zoom, { animate: true });
  } else {
    mapa.flyTo(destino, zoom, { duration: 0.6 });
  }
  mapa.once('moveend', terminar);
  setTimeout(terminar, 1200);
}

function zoomHaciaLoVisible(direccion, ev) {
  const paso = mapa.options.zoomDelta * (ev && ev.shiftKey ? 3 : 1);
  const zoom = Math.max(mapa.getMinZoom(), Math.min(mapa.getMaxZoom(), mapa.getZoom() + direccion * paso));
  const foco = estado.punto ? L.latLng(porId.get(estado.punto).latlng) : centroVisible();
  volarA(foco, zoom, { rapido: true });
}

function centroVisible() {
  const tam = mapa.getSize();
  return mapa.containerPointToLatLng([tam.x / 2, (tam.y - alturaTapada()) / 2]);
}

// La misma prueba que usa el importador (importar_fuentes.py, zona_de), para que un punto y el mapa
// nunca digan zonas distintas: semirrecta hacia el este; en un borde exacto, la zona del vértice más cercano.
function dentroDe(lat, lng, poligono) {
  let adentro = false;
  for (let i = 0; i < poligono.length; i++) {
    const [aLat, aLng] = poligono[i];
    const [bLat, bLng] = poligono[(i + 1) % poligono.length];
    if ((aLat > lat) !== (bLat > lat)) {
      const cruce = aLng + ((lat - aLat) / (bLat - aLat)) * (bLng - aLng);
      if (lng < cruce) adentro = !adentro;
    }
  }
  return adentro;
}
function zonaEn(ll) {
  const i = POLIGONOS.findIndex((pol) => dentroDe(ll.lat, ll.lng, pol));
  if (i >= 0) return ZONAS[i];
  let mejor = 0;
  let distancia = Infinity;
  POLIGONOS.forEach((pol, z) => {
    for (const [a, b] of pol) {
      const d = (ll.lat - a) ** 2 + (ll.lng - b) ** 2;
      if (d < distancia) { distancia = d; mejor = z; }
    }
  });
  return ZONAS[mejor];
}

// La página se queda en la zona que elegiste: mover el mapa no la cambia sola.
// Si el mapa muestra otra zona, aparece un botón para ir a ella.
const irZona = $('#ir-zona');
function pintarIrZona() {
  const z = POLIGONOS.length && !estado.punto ? zonaEn(centroVisible()) : null;
  const otra = z && z.id !== estado.zona ? z : null;
  irZona.hidden = !otra;
  document.body.toggleAttribute('data-ir-zona', Boolean(otra));
  if (!otra) return;
  irZona.dataset.zona = otra.id;
  $('#ir-zona-texto').textContent = `Ir a ${otra.nombre}`;
}
irZona.addEventListener('click', () => {
  const id = irZona.dataset.zona;
  cambiarZona(id, { mover: false });
  pintarIrZona();
  // El botón desaparece: el foco pasa a la pestaña de la zona nueva.
  $(`.zona-tab[data-zona="${id}"]`)?.focus({ preventScroll: true });
});
mapa.on('moveend', () => {
  if (vueloEnCurso) return;
  pintarIrZona();
  if (estado.hoja !== 'minima' && !estado.punto) renderFaltan();
});
mapa.on('zoomend', () => {
  $('#mapa').classList.toggle('mapa--lejos', mapa.getZoom() < zoomComo(2));
  pintarNivelRotulos();
});

// Nombres sobre el mapa: el mapa propio no lleva texto en la imagen. Lejos se ven los distritos; al acercar,
// los barrios. Van sobre los pines (debajo, un pin cortaba el nombre a la mitad), pero no reciben toques:
// el pin de abajo se toca igual. Los lectores de pantalla los saltan: la zona y el sector ya están en la página.
const panelRotulos = mapa.createPane('rotulos');
panelRotulos.style.zIndex = 620; // sobre los pines (600), bajo las etiquetas del punto elegido (650)
panelRotulos.style.pointerEvents = 'none';
function dibujarRotulos(rotulos) {
  for (const [nombre, lat, lng, nivel] of rotulos) {
    L.marker([lat, lng], {
      pane: 'rotulos',
      interactive: false,
      keyboard: false,
      icon: L.divIcon({ className: `rotulo rotulo--${nivel}`, iconSize: null, html: `<span aria-hidden="true">${esc(nombre)}</span>` }),
    }).addTo(mapa);
  }
  pintarNivelRotulos();
}
function pintarNivelRotulos() {
  const z = mapa.getZoom();
  const caja = $('#mapa');
  caja.classList.toggle('mapa--rotulos-1', z >= zoomComo(1) && z < zoomComo(4));
  caja.classList.toggle('mapa--rotulos-2', z >= zoomComo(3.5));
}

/* Página del álbum */

function renderBanda({ saltar = false } = {}) {
  const zona = zonaPorId(estado.zona);
  const { total, pegadas } = cuentas(deZona(zona.id));
  album.dataset.zona = zona.id;
  $('#zona-nombre').textContent = zona.nombre;
  $('#contador-num').textContent = cifra(pegadas);
  $('#contador-total').textContent = ` de ${cifra(total)}`;
  $('#avance-relleno').style.setProperty('--avance', total ? String(pegadas / total) : '0');
  $('#banda-frase').textContent = frase(pegadas, total);
  if (saltar) animar($('#contador-num'), 'salta');
}

function renderZonas() {
  $('#zonas-lista').innerHTML = ZONAS.map((z) => {
    const { total, pegadas } = cuentas(deZona(z.id));
    // El nombre accesible es lo que se ve ("Keys 0/652"); el detalle va en la descripción.
    return `<li><button class="zona-tab" type="button" data-zona="${z.id}" aria-pressed="${z.id === estado.zona}"
      aria-describedby="desc-zona-${z.id}"><span>${esc(z.corto)}</span> <span class="zona-tab-cuenta">${cifra(pegadas)}/${cifra(total)}</span></button>
      <span id="desc-zona-${z.id}" hidden>${esc(z.nombre)}: ${cifra(pegadas)} de ${cifra(total)} láminas pegadas.</span></li>`;
  }).join('');
}

function renderFiltros() {
  const puntos = deZona(estado.zona);
  $('#filtros-lista').innerHTML = GRUPOS.map((g) => {
    const delGrupo = puntos.filter((p) => catPorId(p.cat).grupo === g.id);
    const { total, pegadas, todos } = cuentas(delGrupo);
    const visible = !estado.ocultos.has(g.id);
    const cuenta = g.marcable ? `${cifra(pegadas)}/${cifra(total)}` : cifra(todos);
    const leida = g.marcable ? `${pegadas} de ${total} pegadas en esta zona` : `${todos} en esta zona, no cuentan para el álbum`;
    return `<li><button class="filtro" type="button" data-grupo="${g.id}" aria-pressed="${visible}" aria-describedby="desc-grupo-${g.id}">
      <span class="filtro-icono">${glifoGrupo(g.id)}</span><span class="filtro-nombre">${esc(g.nombre)}</span> <span class="filtro-cuenta">${cuenta}</span></button>
      <span id="desc-grupo-${g.id}" hidden>${leida}. ${visible ? 'Se ven en el mapa y en la página.' : 'Ocultos en el mapa y en la página.'}</span></li>`;
  }).join('') + htmlInterruptorMisiones();
}

function htmlInterruptorMisiones() {
  // Mientras están ocultas no se dice cuántas hay: el número también cuenta algo de la historia.
  const enZona = CATEGORIAS.flatMap((c) => todosDe(estado.zona, c.id)).filter((p) => p.mision).length;
  const cuenta = estado.misiones ? `<span class="filtro-cuenta">${cifra(enZona)}</span>` : '';
  const estadoTexto = estado.misiones ? `Visibles, ${enZona} en esta zona` : 'Ocultas para no arruinarte la historia';
  return `<li><button class="filtro filtro--misiones" type="button" data-misiones aria-pressed="${estado.misiones}" aria-describedby="desc-misiones">
    <span class="filtro-nombre">Misiones</span> ${cuenta}</button>
    <span id="desc-misiones" hidden>Contenido de misiones: ${estadoTexto}.</span></li>`;
}

function htmlLamina(p, { grande = false } = {}) {
  const marcable = esMarcable(p);
  const clases = ['lamina'];
  if (grande) clases.push('lamina--grande');
  if (!marcable) clases.push('es-lugar');
  else if (estado.encontrados.has(p.id)) clases.push('es-pegada');
  if (p.sinVerificar) clases.push('es-dudosa');
  const num = marcable ? `<span class="lamina-num">${dos(p.numero)}</span>` : '<span class="lamina-num" aria-hidden="true"></span>';
  const nombre = grande ? '' : `<span class="lamina-nombre">${esc(p.corto)}</span>`;
  return `<span class="${clases.join(' ')}" data-zona="${p.zona}" style="--giro:${giro(p)}"${grande ? ' aria-hidden="true"' : ''}>${num} ${glifo(p.cat)}${nombre}${marcaDudosa(p)}</span>`;
}

function htmlCasilleros(cat, zona) {
  const puntos = puntosDe(zona.id, cat.id);
  if (puntos.length === 0) {
    return `<p class="seccion-nota">No hay ${esc(cat.nombre.toLowerCase())} en ${esc(zona.nombre)}. El mapa sigue mostrando solo esta categoría en toda Leonida.</p>
      <button class="boton boton-secundario" type="button" data-cerrar-seccion>Ver todas las categorías</button>`;
  }
  const visibles = puntos.slice(0, estado.mostrar);
  const resto = puntos.length - visibles.length;
  const casillas = visibles.map((p) => `<li><button class="casillero" type="button" data-punto="${esc(p.id)}" aria-label="${esc(etiquetaCasillero(p))}"
      ${estado.punto === p.id ? 'aria-current="true"' : ''}>${htmlLamina(p)}</button></li>`).join('');
  return `<p class="seccion-nota">El mapa muestra solo esta categoría.</p>
    <ol class="casilleros">${casillas}</ol>
    ${resto > 0 ? `<button class="boton boton-secundario mas" type="button" data-mas>Ver ${cifra(Math.min(resto, POR_TANDA))} más de ${cifra(resto)}</button>` : ''}`;
}

function renderIndice() {
  const zona = zonaPorId(estado.zona);
  const grupos = GRUPOS.filter((g) => !estado.ocultos.has(g.id));
  const bloques = grupos.map((g) => {
    const cats = CATEGORIAS.filter((c) => c.grupo === g.id && (puntosDe(zona.id, c.id).length > 0 || c.id === estado.seccion));
    if (cats.length === 0) return '';
    const filas = cats.map((c) => {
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
    }).join('');
    return `<h3 class="indice-grupo">${esc(g.nombre)}${g.marcable ? '' : ' <span>(no cuentan para el álbum)</span>'}</h3><ul class="secciones">${filas}</ul>`;
  }).join('');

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
function pendientesDe(zonaId) {
  const grupos = GRUPOS.filter((g) => g.marcable && !estado.ocultos.has(g.id));
  return grupos.flatMap((g) => CATEGORIAS.filter((c) => c.grupo === g.id && (!estado.seccion || c.id === estado.seccion)))
    .flatMap((c) => puntosDe(zonaId, c.id))
    .filter((p) => !estado.encontrados.has(p.id));
}
const porCercania = (lista, lat, lng) => lista
  .map((p) => [(p.latlng[0] - lat) ** 2 + (p.latlng[1] - lng) ** 2, p])
  .sort((a, b) => a[0] - b[0]).map(([, p]) => p);
// La lámina que falta más cerca de la que acabas de abrir, en la misma zona y con los mismos filtros.
function siguientePendiente(p) {
  return porCercania(pendientesDe(p.zona).filter((q) => q.id !== p.id), p.latlng[0], p.latlng[1])[0] || null;
}
function renderFaltan() {
  if (!PUNTOS.length) return; // el mapa se mueve antes de que lleguen los puntos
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
  const c = PUNTOS.length ? centroVisible() : null;
  const mapaEnOtra = c && POLIGONOS.length && zonaEn(c).id !== zona.id;
  const cerca = (c ? porCercania(pendientes, c.lat, c.lng) : pendientes).slice(0, MAX_FALTAN);
  $('#faltan-titulo').textContent = mapaEnOtra ? `Te faltan en ${zona.nombre}`
    : total > MAX_FALTAN ? 'Te faltan cerca' : `Te ${total === 1 ? 'falta' : 'faltan'} ${cifra(total)} aquí`;
  lista.innerHTML = cerca.map((p) => `<li><button class="casillero" type="button" data-punto="${esc(p.id)}" aria-label="${esc(etiquetaCasillero(p))}">${htmlLamina(p)}</button></li>`).join('');
}

function renderPagina({ cambiaZona = false, saltar = false } = {}) {
  renderBanda({ saltar });
  if (!estado.punto) renderFaltan();
  renderZonas();
  renderFiltros();
  pagina.classList.toggle('con-ficha', Boolean(estado.punto));
  album.dataset.vista = estado.punto ? 'ficha' : 'pagina';
  if (estado.punto) {
    vista.hidden = true;
    ficha.hidden = false;
    renderFicha(porId.get(estado.punto));
  } else {
    ficha.hidden = true;
    vista.hidden = false;
    renderIndice();
  }
  if (cambiaZona) animar(pagina, 'cambia');
  pintarIrZona();
}

function mostrarPestana(id) {
  // Solo desplaza la fila de pestañas, sin mover la página.
  const tab = $(`.zona-tab[data-zona="${id}"]`);
  const fila = $('#zonas-lista');
  if (tab && fila) fila.scrollLeft = Math.max(0, tab.offsetLeft - fila.offsetLeft - 16);
}

function cambiarZona(id, { mover }) {
  const anterior = estado.punto;
  estado.zona = id;
  estado.punto = null;
  estado.mostrar = POR_TANDA;
  renderPagina({ cambiaZona: true });
  mostrarPestana(id);
  if (anterior) { sincronizarMarcadores(); actualizarPin(porId.get(anterior)); }
  actualizarURL();
  if (mover) volarA(zonaPorId(id).centro, zoomComo(2.5));
}

function abrirSeccion(id) {
  estado.seccion = estado.seccion === id ? null : id;
  estado.mostrar = POR_TANDA;
  renderIndice();
  sincronizarMarcadores();
  actualizarURL();
  $(`.seccion-cabeza[data-seccion="${id}"]`)?.focus({ preventScroll: true });
}

/* Ficha */

// Lámina boca abajo: se ve la categoría y la zona, nunca el nombre ni la nota, hasta que la persona decide.
function renderFichaTapada(p) {
  const zona = zonaPorId(p.zona);
  const cat = catPorId(p.cat);
  ficha.dataset.zona = p.zona;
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
function htmlTrasPegar(p) {
  const siguiente = siguientePendiente(p);
  if (!siguiente) return '<button class="boton boton-secundario" type="button" data-accion="volver">Volver a la página</button>';
  return `<button class="boton boton-principal" type="button" data-accion="siguiente" data-punto-siguiente="${esc(siguiente.id)}">
    Siguiente que te falta cerca</button>`;
}

function renderFicha(p) {
  if (tapado(p)) return renderFichaTapada(p);
  const zona = zonaPorId(p.zona);
  const cat = catPorId(p.cat);
  const marcable = esMarcable(p);
  const pegada = estado.encontrados.has(p.id);
  const inspirado = p.real ? p.real.split(',')[0] : '';
  ficha.dataset.zona = p.zona;
  const datos = [
    ['Categoría', esc(cat.nombre)],
    p.tipo && p.tipo !== cat.nombre ? ['Tipo', esc(p.tipo)] : null,
    p.area ? ['Sector', esc(p.area)] : null,
    inspirado ? ['Inspirado en', esc(inspirado)] : null,
    marcable && pegada ? ['En tu álbum', `Pegada <button class="ficha-despegar" type="button" data-accion="despegar">Despegar</button>`] : null,
    p.sinVerificar ? ['Sin verificar', 'nadie lo ha confirmado todavía'] : null,
    p.mision ? ['Misiones', 'su nota menciona misiones o la historia'] : null,
    ['Fuente', `<a href="${enlaceSeguro(p.fuente.url)}" target="_blank" rel="noopener">${esc(p.fuente.nombre)}</a>`],
  ].filter(Boolean);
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
    ${marcable ? `<div class="ficha-acciones">${pegada ? htmlTrasPegar(p)
      : `<button class="boton boton-principal" type="button" data-accion="pegar">${icono('check')} La encontré</button>`}</div>`
      : '<p class="ficha-lugar">Es un lugar del mapa, no una lámina: no cuenta para tu álbum.</p>'}
    ${p.texto ? `<div class="ficha-nota"><p class="ficha-nota-titulo">Nota de ${esc(p.fuente.nombre)}, en inglés</p><p lang="en">${esc(p.texto)}</p></div>` : ''}`;
}

function elegir(id, { enfocar = true } = {}) {
  id = resolver(id);
  const p = porId.get(id);
  if (!p) return;
  const anterior = estado.punto;
  estado.punto = id;
  estado.zona = p.zona;
  if (!escritorio.matches && estado.hoja === 'minima') ponerHoja('asomada');
  renderPagina();
  pagina.scrollTop = 0;
  sincronizarMarcadores();
  if (anterior && anterior !== id) actualizarPin(porId.get(anterior));
  // Boca abajo tampoco se muestra dónde está: la ubicación también puede contar la historia.
  if (!tapado(p)) {
    actualizarPin(p);
    volarA(p.latlng, Math.max(mapa.getZoom(), zoomComo(3)));
  }
  actualizarURL();
  if (enfocar) $('#ficha-nombre')?.focus({ preventScroll: true });
}

function revelar(p) {
  estado.revelados.add(p.id);
  renderPagina();
  sincronizarMarcadores();
  actualizarPin(p);
  volarA(p.latlng, Math.max(mapa.getZoom(), zoomComo(3)));
  $('#ficha-nombre')?.focus({ preventScroll: true });
}

function cerrarFicha() {
  const id = estado.punto;
  estado.punto = null;
  renderPagina();
  sincronizarMarcadores();
  if (id) {
    actualizarPin(porId.get(id));
    $(`.casillero[data-punto="${CSS.escape(id)}"]`)?.focus({ preventScroll: false });
  }
  actualizarURL();
}

function pegar(p) {
  estado.encontrados.add(p.id);
  guardarProgreso();
  renderPagina({ saltar: true });
  animar($('.ficha .lamina--grande'), 'pegando');
  actualizarPin(p, { pegando: true });
  $('.ficha-acciones .boton')?.focus({ preventScroll: true });
  const zona = zonaPorId(p.zona);
  const enZona = cuentas(deZona(p.zona));
  const enCat = cuentas(puntosDe(p.zona, p.cat));
  if (enZona.pegadas === enZona.total) avisar(`Página de ${zona.nombre} completa. Ni la policía te sigue el ritmo.`);
  else if (enCat.pegadas === enCat.total) avisar(`${catPorId(p.cat).nombre} de ${zona.nombre}: completo. Siguiente.`);
  else avisar('Pegada. Una menos.', { accion: { texto: 'Deshacer', hacer: () => despegar(p, { deshaciendo: true }) } });
}

function despegar(p, { deshaciendo = false } = {}) {
  estado.encontrados.delete(p.id);
  guardarProgreso();
  renderPagina();
  actualizarPin(p);
  $('[data-accion="pegar"]')?.focus({ preventScroll: true });
  avisar(deshaciendo ? 'Listo, la despegamos.' : 'Despegada. Pasa en las mejores familias.');
}

async function compartir(p) {
  const url = `${location.href.split(/[?#]/)[0]}?punto=${encodeURIComponent(p.id)}`;
  const cat = catPorId(p.cat);
  const texto = esMarcable(p) ? `${cat.nombre} ${dos(p.numero)} de ${zonaPorId(p.zona).nombre}: ${p.nombre}` : `${p.nombre}, ${zonaPorId(p.zona).nombre}`;
  if (navigator.share) {
    try { await navigator.share({ title: `${p.nombre} | Leonidario`, text: texto, url }); return; } catch (e) {
      if (e.name === 'AbortError') return; // la persona cerró el menú de compartir
      // Si el sistema no deja compartir, se copia el enlace.
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    avisar('Enlace copiado. Pásaselo a quien quieras.');
  } catch (e) {
    avisar('No pudimos copiar el enlace. Cópialo desde la barra de direcciones.');
  }
}

/* Eventos de la página */

pagina.addEventListener('click', (ev) => {
  const zonaTab = ev.target.closest('.zona-tab');
  if (zonaTab) {
    const id = zonaTab.dataset.zona;
    cambiarZona(id, { mover: true });
    $(`.zona-tab[data-zona="${id}"]`)?.focus({ preventScroll: true });
    return;
  }

  const filtro = ev.target.closest('[data-grupo]');
  if (filtro) {
    const g = filtro.dataset.grupo;
    if (estado.ocultos.has(g)) estado.ocultos.delete(g);
    else estado.ocultos.add(g);
    // Una categoría abierta de un grupo que se oculta se cierra con él.
    if (estado.seccion && estado.ocultos.has(catPorId(estado.seccion).grupo)) estado.seccion = null;
    sincronizarMarcadores();
    renderFiltros();
    if (!estado.punto) renderIndice();
    actualizarURL();
    $(`.filtro[data-grupo="${g}"]`)?.focus({ preventScroll: true });
    return;
  }

  if (ev.target.closest('[data-misiones]')) {
    estado.misiones = !estado.misiones;
    try { localStorage.setItem('leonidario:misiones', estado.misiones ? 'visibles' : 'ocultas'); } catch (e) { /* modo privado */ }
    estado.mostrar = POR_TANDA;
    // Al ocultarlas, también se cierra una ficha de misión abierta y se olvidan las vistas una por una.
    if (!estado.misiones) {
      estado.revelados.clear();
      const abierto = estado.punto && porId.get(estado.punto);
      if (abierto && abierto.mision) {
        estado.punto = null;
        actualizarPin(abierto);
        actualizarURL();
      }
    }
    sincronizarMarcadores();
    renderPagina();
    $('[data-misiones]')?.focus({ preventScroll: true });
    avisar(estado.misiones ? 'Misiones a la vista. Bajo tu responsabilidad.' : 'Misiones ocultas. La historia queda intacta.');
    return;
  }

  if (ev.target.closest('[data-mostrar-todo]')) {
    estado.ocultos.clear();
    sincronizarMarcadores();
    renderPagina();
    return;
  }

  const cabeza = ev.target.closest('.seccion-cabeza');
  if (cabeza) { abrirSeccion(cabeza.dataset.seccion); return; }

  if (ev.target.closest('[data-cerrar-seccion]')) { abrirSeccion(estado.seccion); return; }

  if (ev.target.closest('[data-mas]')) {
    const desde = estado.mostrar;
    estado.mostrar += POR_TANDA;
    renderIndice();
    // El foco sigue en la primera lámina nueva, para no volver al principio de la lista.
    $(`.seccion.es-abierta .casilleros li:nth-child(${desde + 1}) .casillero`)?.focus();
    return;
  }

  const casillero = ev.target.closest('.casillero');
  if (casillero) { elegir(casillero.dataset.punto); return; }

  const accion = ev.target.closest('[data-accion]');
  if (accion && estado.punto) {
    const p = porId.get(estado.punto);
    if (accion.dataset.accion === 'volver') cerrarFicha();
    if (accion.dataset.accion === 'pegar') pegar(p);
    if (accion.dataset.accion === 'despegar') despegar(p);
    if (accion.dataset.accion === 'compartir') compartir(p);
    if (accion.dataset.accion === 'revelar') revelar(p);
    if (accion.dataset.accion === 'siguiente') elegir(accion.dataset.puntoSiguiente);
  }
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && estado.punto && !document.querySelector('dialog[open]')) cerrarFicha();
});

/* Hoja inferior en el celular */

const ESTADOS_HOJA = ['minima', 'asomada', 'abierta'];
const asa = $('#asa');

// Un solo cálculo de las tres alturas, para CSS y JS. Parte del alto que de verdad se ve
// (visualViewport descuenta el teclado) menos la barra y el área segura de arriba.
// Asomada deja al mapa al menos la mitad. Si no caben tres alturas distintas, la hoja usa dos.
const MINIMA = 118;
function alturasHoja() {
  const visible = window.visualViewport?.height ?? window.innerHeight;
  const util = Math.max(0, visible - $('.escenario').getBoundingClientRect().top);
  const abierta = Math.max(util - 16, 44);
  const minima = Math.min(MINIMA, abierta);
  const asomada = Math.min(Math.round(util / 2), abierta);
  const compacta = asomada - minima < 60 || abierta - asomada < 60;
  return { minima, asomada: compacta ? abierta : asomada, abierta, compacta };
}
function aplicarAlturas() {
  const a = alturasHoja();
  album.style.setProperty('--alto-minima', `${a.minima}px`);
  album.style.setProperty('--alto-asomada', `${a.asomada}px`);
  album.style.setProperty('--alto-abierta', `${a.abierta}px`);
  return a;
}

// Tocar el asa recorre asomada → abierta → mínima → asomada. Su nombre dice qué hará el próximo toque.
const SIGUIENTE = { asomada: 'abierta', abierta: 'minima', minima: 'asomada' };
const NOMBRE_ASA = { abierta: 'Abrir la página completa', minima: 'Minimizar la página', asomada: 'Mostrar la página' };
function siguienteHoja(nombre) {
  const siguiente = SIGUIENTE[nombre];
  return alturasHoja().compacta && siguiente === 'asomada' ? 'abierta' : siguiente;
}

function ponerHoja(nombre) {
  const a = aplicarAlturas();
  if (a.compacta && nombre === 'asomada') nombre = 'abierta';
  estado.hoja = nombre;
  album.dataset.hoja = nombre;
  document.body.dataset.hoja = escritorio.matches ? 'al-lado' : nombre;
  pagina.inert = !escritorio.matches && nombre === 'minima';
  asa.setAttribute('aria-expanded', String(nombre !== 'minima'));
  asa.setAttribute('aria-label', NOMBRE_ASA[siguienteHoja(nombre)]);
  document.documentElement.style.setProperty('--alto-hoja', `${a[nombre]}px`);
}
// El teclado, la rotación y las barras del navegador cambian el alto útil.
const reacomodar = () => { if (!escritorio.matches) ponerHoja(estado.hoja); };
window.visualViewport?.addEventListener('resize', reacomodar);
window.addEventListener('resize', reacomodar);

let arrastre = null;
let huboArrastre = false;
// El arrastre solo mueve la hoja con transform: alto visible = alto de página abierta menos lo desplazado.
const altoVisibleActual = () => window.innerHeight - album.getBoundingClientRect().top;
asa.addEventListener('pointerdown', (ev) => {
  if (escritorio.matches) return;
  arrastre = { y0: ev.clientY, h0: altoVisibleActual() };
  huboArrastre = false;
  asa.setPointerCapture(ev.pointerId);
});
asa.addEventListener('pointermove', (ev) => {
  if (!arrastre) return;
  const dy = ev.clientY - arrastre.y0;
  if (Math.abs(dy) > 6) huboArrastre = true;
  if (!huboArrastre) return;
  const { minima, abierta } = alturasHoja();
  const h = Math.min(abierta, Math.max(minima, arrastre.h0 - dy));
  album.classList.add('arrastrando');
  album.style.transform = `translateY(${abierta - h}px)`;
});
asa.addEventListener('pointerup', () => {
  if (!arrastre) return;
  const h = altoVisibleActual();
  arrastre = null;
  album.classList.remove('arrastrando');
  album.style.transform = '';
  if (!huboArrastre) return;
  const alturas = alturasHoja();
  const cercano = ESTADOS_HOJA.reduce((a, b) => (Math.abs(alturas[b] - h) < Math.abs(alturas[a] - h) ? b : a));
  ponerHoja(cercano);
});
// Si el sistema cancela el gesto (una llamada, un gesto del navegador), la hoja vuelve a donde estaba.
function cancelarArrastre() {
  if (!arrastre) return;
  arrastre = null;
  huboArrastre = false;
  album.classList.remove('arrastrando');
  album.style.transform = '';
}
asa.addEventListener('pointercancel', cancelarArrastre);
asa.addEventListener('lostpointercapture', cancelarArrastre);
asa.addEventListener('click', () => {
  if (huboArrastre) { huboArrastre = false; return; }
  ponerHoja(siguienteHoja(estado.hoja));
});

// "Ver por categoría" abre la hoja y lleva al índice.
$('#faltan-ver').addEventListener('click', () => {
  ponerHoja('abierta');
  pagina.scrollTo({ top: $('#zonas').offsetTop - 8, behavior: movimientoReducido.matches ? 'auto' : 'smooth' });
  $('#zonas').focus({ preventScroll: true });
});

// Con mouse, la rueda vertical desplaza en horizontal las filas de pestañas y filtros.
for (const fila of [$('#zonas-lista'), $('#filtros-lista')]) {
  fila.addEventListener('wheel', (ev) => {
    if (Math.abs(ev.deltaY) <= Math.abs(ev.deltaX) || fila.scrollWidth <= fila.clientWidth) return;
    fila.scrollLeft += ev.deltaY;
    ev.preventDefault();
  }, { passive: false });
}

escritorio.addEventListener('change', () => {
  ponerHoja(estado.hoja);
  setTimeout(() => mapa.invalidateSize(), 50);
});

/* Búsqueda */

const buscador = $('#buscador');
const campoBuscar = $('#buscar');
const resumen = $('#buscador-resumen');
const resultados = $('#resultados');
const MAX_RESULTADOS = 40;

function buscar() {
  const q = normalizar(campoBuscar.value.trim());
  if (!q) {
    resumen.textContent = PUNTOS.length ? `Escribe para buscar entre ${cifra(PUNTOS.length)} puntos de toda Leonida.` : 'Los puntos todavía no cargan.';
    resultados.innerHTML = '';
    return;
  }
  if (PUNTOS.length && PUNTOS[0].buscable === undefined) {
    for (const p of PUNTOS) p.buscable = normalizar(`${p.nombre} ${catPorId(p.cat).nombre} ${zonaPorId(p.zona).nombre} ${p.area} ${p.tipo || ''}`);
  }
  const palabras = q.split(/\s+/);
  const coinciden = PUNTOS.filter((p) => palabras.every((w) => p.buscable.includes(w)));
  const hallados = coinciden.filter(aLaVista);
  // Con las misiones ocultas no se dice si hay coincidencias entre ellas: eso también cuenta algo.
  const notaOcultas = estado.misiones ? '' : ' Las misiones están ocultas.';
  // Primero los nombres que empiezan con lo escrito, después las láminas, al final los lugares.
  const orden = (p) => (normalizar(p.nombre).startsWith(q) ? 0 : 2) + (esMarcable(p) ? 0 : 1);
  hallados.sort((a, b) => orden(a) - orden(b));
  if (hallados.length === 0) resumen.textContent = estado.misiones ? 'Nada con ese nombre. Prueba con otra palabra.'
    : 'Nada con ese nombre. Si buscas algo de una misión, actívalas con el interruptor "Misiones" de la página.';
  else if (hallados.length > MAX_RESULTADOS) resumen.textContent = `${cifra(hallados.length)} resultados. Te muestro los primeros ${MAX_RESULTADOS}: escribe más para afinar.${notaOcultas}`;
  else resumen.textContent = `${cifra(hallados.length)} ${hallados.length === 1 ? 'resultado' : 'resultados'}.${notaOcultas}`;
  resultados.innerHTML = hallados.slice(0, MAX_RESULTADOS).map((p) => {
    const z = zonaPorId(p.zona);
    const marcable = esMarcable(p);
    const pegada = marcable && estado.encontrados.has(p.id);
    const clases = `lamina lamina--mini${pegada ? ' es-pegada' : ''}${p.sinVerificar ? ' es-dudosa' : ''}`;
    return `<li><button class="resultado" type="button" data-punto="${esc(p.id)}">
      <span class="${clases}" data-zona="${p.zona}" aria-hidden="true">${glifo(p.cat)}${marcaDudosa(p)}</span>
      <span><span class="resultado-nombre">${esc(p.nombre)}</span>
      <span class="resultado-meta">${esc(catPorId(p.cat).nombre)}${marcable ? ` ${dos(p.numero)}` : ''} · ${esc(z.nombre)}${pegada ? ' · pegada' : ''}</span></span>
    </button></li>`;
  }).join('');
}
campoBuscar.addEventListener('input', buscar);
resultados.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-punto]');
  if (!b) return;
  buscador.close();
  elegir(b.dataset.punto);
});

/* Diálogos */

document.addEventListener('click', (ev) => {
  const abre = ev.target.closest('[data-abre]');
  if (abre) {
    ev.preventDefault();
    const d = document.getElementById(abre.dataset.abre);
    d.showModal();
    if (d === buscador) { buscar(); campoBuscar.focus(); }
  }
  if (ev.target.closest('[data-cierra]')) ev.target.closest('dialog').close();
});
document.querySelectorAll('dialog').forEach((d) => {
  d.addEventListener('click', (ev) => { if (ev.target === d) d.close(); });
});

const AUTORES_GLIFOS = { lorc: 'Lorc', delapouite: 'Delapouite', 'john-colburn': 'John Colburn', skoll: 'Skoll', andymeneely: 'Andy Meneely' };
function renderFuentes() {
  $('#acerca-cuantos').textContent = cifra(PUNTOS.length);
  $('#acerca-misiones').textContent = cifra(PUNTOS.filter((p) => p.mision).length);
  $('#fuentes-lista').innerHTML = FUENTES.map((f) => {
    const licencia = f.licenciaUrl
      ? `<a href="${enlaceSeguro(f.licenciaUrl)}" target="_blank" rel="noopener">${esc(f.licencia)}</a>`
      : esc(f.licencia);
    const aviso = f.aviso ? ` Aviso de la fuente: “${esc(f.aviso)}”.` : '';
    return `<li><a href="${enlaceSeguro(f.url)}" target="_blank" rel="noopener">${esc(f.nombre)}</a>,
      de ${esc(f.autor)}. Licencia ${licencia}. ${esc(f.uso)}${aviso}</li>`;
  }).join('');
  // Registro de cada glifo: título, autor y enlace al original en game-icons.net.
  const usados = [...GRUPOS.map((g) => [g.nombre, g.glifo]), ...CATEGORIAS.map((c) => [c.nombre, c.glifo])];
  $('#glifos-lista').innerHTML = usados.map(([nombre, ruta]) => {
    const [autor, archivo] = ruta.split('/');
    const titulo = archivo.replace(/-/g, ' ').replace(/^./, (l) => l.toUpperCase());
    return `<li>${esc(nombre)}: <a href="${enlaceSeguro(`https://game-icons.net/1x1/${autor}/${archivo}.html`)}" target="_blank" rel="noopener">${esc(titulo)}</a>, de ${esc(AUTORES_GLIFOS[autor] || autor)}</li>`;
  }).join('');
}

// Borrar el progreso pide un segundo toque: no se puede deshacer.
const botonBorrar = $('#reiniciar');
let confirmarBorrado = null;
botonBorrar.addEventListener('click', () => {
  if (!confirmarBorrado) {
    botonBorrar.textContent = 'Toca otra vez para borrar todo';
    confirmarBorrado = setTimeout(() => { botonBorrar.textContent = 'Borrar mi progreso'; confirmarBorrado = null; }, 5000);
    return;
  }
  clearTimeout(confirmarBorrado);
  confirmarBorrado = null;
  botonBorrar.textContent = 'Borrar mi progreso';
  const pegadas = [...estado.encontrados];
  estado.encontrados = new Set();
  progresoSinPunto = [];
  guardarProgreso();
  renderPagina();
  pegadas.forEach((id) => actualizarPin(porId.get(id)));
  $('#acerca').close();
  avisar(almacen.pendiente ? 'Álbum en blanco en esta página, pero no pudimos guardarlo.' : 'Progreso borrado. Álbum en blanco otra vez.');
});

/* Tema */

const botonTema = $('#boton-tema');
function pintarBotonTema() {
  const oscuro = document.documentElement.dataset.tema === 'oscuro';
  botonTema.innerHTML = icono(oscuro ? 'sun' : 'moon');
  botonTema.setAttribute('aria-label', oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
}
botonTema.addEventListener('click', () => {
  const nuevo = document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro';
  document.documentElement.dataset.tema = nuevo;
  try { localStorage.setItem('leonidario:tema', nuevo); } catch (e) { /* modo privado */ }
  pintarBotonTema();
});
pintarBotonTema();

/* URL */

function actualizarURL() {
  const u = new URL(location.href);
  u.search = '';
  if (estado.punto) {
    u.searchParams.set('punto', estado.punto);
  } else {
    u.searchParams.set('zona', estado.zona);
    if (estado.seccion) u.searchParams.set('cat', estado.seccion);
  }
  history.replaceState(null, '', u);
}

/* Versión publicada */

// La ruta de los datos lleva su huella en el nombre (versionar.py) y sale de la precarga de index.html,
// así hay un solo lugar que la dice.
const URL_DATOS = document.querySelector('link[rel="preload"][as="fetch"]').getAttribute('href');
const VERSION = document.querySelector('meta[name="leonidario-version"]')?.content || '';

// Al volver a la pestaña, si se publicó otra versión, se ofrece recargar. Con cambios sin guardar,
// el navegador pregunta antes (beforeunload).
let ultimaConsulta = 0;
async function buscarVersionNueva() {
  if (!VERSION || Date.now() - ultimaConsulta < 5 * 60 * 1000) return;
  ultimaConsulta = Date.now();
  try {
    const r = await fetch('version.json', { cache: 'no-store' });
    const { version } = await r.json();
    if (version && version !== VERSION) {
      avisar('Hay una versión nueva del mapa.', { accion: { texto: 'Recargar', hacer: () => location.reload() } });
    }
  } catch (e) { /* sin red: se vuelve a intentar la próxima vez */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') buscarVersionNueva(); });

/* Mudanza desde leonidario.vercel.app */

// La página vieja manda el progreso y las preferencias en #traer= (ver index.html). Se quita de la
// dirección de inmediato, antes de que actualizarURL la copie o alguien comparta el enlace.
async function leerMudanza() {
  const m = location.hash.match(/^#traer=([jz])\.(.*)$/);
  if (!m) return null;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    let texto;
    if (m[1] === 'j') texto = decodeURIComponent(m[2]);
    else {
      const bytes = Uint8Array.from(atob(m[2].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
      texto = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    const d = JSON.parse(texto);
    return {
      ids: Array.isArray(d.e) ? d.e.filter((id) => typeof id === 'string') : [],
      tema: ['claro', 'oscuro'].includes(d.t) ? d.t : null,
      misiones: ['visibles', 'ocultas'].includes(d.m) ? d.m : null,
    };
  } catch (e) {
    return { ids: [], fallo: true };
  }
}
const mudanza = leerMudanza();

// Se une con lo que ya hubiera en leonidario.app, sin quitar nada. Las preferencias traídas solo
// se usan si aquí no hay una elegida.
function aplicarMudanza({ ids, tema, misiones, fallo }) {
  repartir(ids, estado.encontrados);
  if (ids.length) guardarProgreso();
  if (tema && !leerPreferencia('leonidario:tema')) {
    document.documentElement.dataset.tema = tema;
    try { localStorage.setItem('leonidario:tema', tema); } catch (e) { /* modo privado */ }
    pintarBotonTema();
  }
  if (misiones && !leerPreferencia('leonidario:misiones')) {
    estado.misiones = misiones === 'visibles';
    try { localStorage.setItem('leonidario:misiones', misiones); } catch (e) { /* modo privado */ }
  }
  const traidas = ids.filter((id) => porId.has(resolver(id))).length;
  let detalle = '';
  if (fallo) detalle = ' No pudimos traer tu progreso de la dirección anterior, pero allá sigue intacto.';
  else if (traidas === 1) detalle = ' Trajimos tu lámina pegada.';
  else if (traidas > 1) detalle = ` Trajimos tus ${cifra(traidas)} láminas pegadas.`;
  avisar(`Leonidario ahora está en leonidario.app.${detalle} Guarda esta dirección.`, {
    accion: { texto: 'Entendido', hacer: () => {} },
  });
}

/* Inicio */

ponerHoja('asomada');
// La vista inicial se fija ya, con la zona del enlace, para que las teselas que se piden ahora sean las
// definitivas y no haya que recentrar cuando llegan los puntos. Son los centros de datos/leonida.json;
// si el JSON trae otro, iniciar() recentra.
const CENTROS = {
  'vice-city': [-233.69, 234.12], 'leonida-keys': [-383.49, 186.06], grassrivers: [-318.64, 153.19],
  'mount-kalaga': [-86.33, 172.27], ambrosia: [-157.47, 216.71], 'port-gellhorn': [-172.59, 102.31],
};
const zonaDelEnlace = new URLSearchParams(location.search).get('zona');
const centroInicial = CENTROS[zonaDelEnlace] || CENTROS[estado.zona];
function verZona(centro) {
  mapa.setView(centro, zoomComo(2), { animate: false });
  mapa.panBy([0, alturaTapada() / 2], { animate: false });
}
verZona(centroInicial);

async function iniciar() {
  vacio.hidden = false;
  vacio.innerHTML = '<p>Ordenando las láminas de Leonida.</p>';
  let datos;
  try {
    const r = await fetch(URL_DATOS);
    if (!r.ok) throw new Error(String(r.status));
    datos = await r.json();
  } catch (e) {
    vacio.innerHTML = `<p>No pudimos cargar los puntos. Revisa tu conexión y vuelve a intentar.</p>
      <button class="boton boton-secundario" type="button" id="reintentar-datos">${icono('arrow-clockwise')} Reintentar</button>`;
    $('#reintentar-datos').addEventListener('click', iniciar, { once: true });
    return;
  }
  prepararDatos(datos);
  dibujarRotulos(datos.rotulos || []);
  estado.encontrados = cargarProgreso();
  // Con la copia hecha, se reemplaza lo ilegible por un progreso válido para no copiarlo en cada visita.
  if (almacen.respaldo) guardarProgreso();
  else pintarAvisoGuardado();
  const traido = await mudanza;
  if (traido) aplicarMudanza(traido);
  renderFuentes();

  const params = new URLSearchParams(location.search);
  const zonaInicial = params.get('zona');
  const catInicial = params.get('cat');
  const puntoInicial = params.get('punto');
  if (zonaInicial && zonaPorId(zonaInicial)) estado.zona = zonaInicial;
  if (catInicial && catPorId(catInicial)) {
    estado.seccion = catInicial;
    estado.ocultos.delete(catPorId(catInicial).grupo);
  }
  sincronizarMarcadores();
  renderPagina();
  const zona = zonaPorId(estado.zona);
  const igual = (a, b) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;
  if (!igual(zona.centro, centroInicial)) verZona(zona.centro);
  $('#mapa').classList.toggle('mapa--lejos', mapa.getZoom() < zoomComo(2));
  if (puntoInicial && porId.has(resolver(puntoInicial))) elegir(puntoInicial, { enfocar: false });
  // Un enlace a una categoría la deja a la vista aunque esté más abajo en el índice.
  else if (estado.seccion) $('.seccion.es-abierta')?.scrollIntoView({ block: 'start' });
}
iniciar();
