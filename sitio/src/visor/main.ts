// Arranque del visor. Los demás módulos solo declaran; aquí se instalan en orden y se cargan los puntos.
import urlDatos from '../datos/leonida.json?url';
import { instalarDialogos, renderFuentes } from './acerca';
import { avisar, instalarAvisos } from './avisos';
import { instalarBuscador } from './buscador';
import { instalarCuenta } from './cuenta';
import { existeCat, existeZona, catPorId, D, prepararDatos, resolver, zonaPorId, type DatosCrudos } from './datos';
import { estado } from './estado';
import { elegir } from './ficha';
import { catalogo, guardarProgreso, instalarGuardado, pintarAvisoGuardado } from './guardado';
import { alCambiarAltoDeHoja, instalarHoja, ponerHoja } from './hoja';
import { icono } from './iconos';
import { dibujarRotulos, instalarMapa, mapa, pintarIrZona, pintarLejania, verTodo, verZona } from './mapa';
import { leerMudanza, type Mudanza } from './mudanza';
import { instalarPagina, pedirFaltan, renderPagina } from './pagina';
import { instalarPines, sincronizarMarcadores } from './pines';
import { progreso } from './progreso';
import { registrarCambio } from './sincronizacion';
import { instalarTema, ponerTema } from './tema';
import { instalarTeselas } from './teselas';
import { ponerMetadatos } from './url';
import { instalarVersion } from './version';
import { $, $opcional, cifra, guardarPreferencia, leerPreferencia } from './util';

const vacio = $('#vacio');
const mudanza = leerMudanza();

// Se une con lo que ya hubiera en leonidario.app, sin quitar nada. Las preferencias traídas solo
// se usan si aquí no hay una elegida.
function aplicarMudanza({ ids, tema, misiones, fallo }: Mudanza): void {
  // Si ya hay sesión, lo traído también se sube a la cuenta; si no, se sube al entrar.
  for (const id of progreso.repartir(ids, estado.encontrados, catalogo)) void registrarCambio(id, 1);
  if (ids.length) guardarProgreso();
  if (tema && !leerPreferencia('leonidario:tema')) ponerTema(tema);
  if (misiones && !leerPreferencia('leonidario:misiones')) {
    estado.misiones = misiones === 'visibles';
    guardarPreferencia('leonidario:misiones', misiones);
  }
  const traidas = ids.filter((id) => D.porId.has(resolver(id))).length;
  let detalle = '';
  if (fallo) detalle = ' No pudimos traer tu progreso de la dirección anterior, pero allá sigue intacto.';
  else if (traidas === 1) detalle = ' Trajimos tu lámina pegada.';
  else if (traidas > 1) detalle = ` Trajimos tus ${cifra(traidas)} láminas pegadas.`;
  avisar(`Leonidario ahora está en leonidario.app.${detalle} Guarda esta dirección.`, {
    accion: { texto: 'Entendido', hacer: () => {} },
  });
}

instalarAvisos();
instalarHoja({ alCambiarDiseno: () => setTimeout(() => mapa.invalidateSize(), 50) });
instalarMapa();
instalarTeselas();
instalarPines();
instalarPagina();
// Los pendientes cercanos dependen del centro de la parte visible del mapa, que cambia con el alto de la hoja. Con la
// hoja mínima no se rehacen al mover el mapa: se rehacen al volver a mostrarla.
// "Ir a otra zona" también depende de ese centro (revisión Codex 10, N11).
alCambiarAltoDeHoja(() => {
  pintarIrZona();
  if (!estado.punto) pedirFaltan();
});
instalarGuardado();
instalarBuscador();
instalarDialogos();
instalarTema();
instalarVersion();
instalarCuenta();

ponerHoja('asomada');
// La vista inicial se fija ya, con la zona del enlace, para que las teselas que se piden ahora sean las
// definitivas y no haya que recentrar cuando llegan los puntos. Son los centros de datos/leonida.json;
// si el JSON trae otro, iniciar() recentra.
const CENTROS: Record<string, [number, number]> = {
  'vice-city': [-233.69, 234.12],
  'leonida-keys': [-383.49, 186.06],
  grassrivers: [-318.64, 153.19],
  'mount-kalaga': [-86.33, 172.27],
  ambrosia: [-157.47, 216.71],
  'port-gellhorn': [-172.59, 102.31],
};
// La zona con que abre: la de la página (/vice-city, ...; la portada abre en Vice City). Un enlace viejo /?zona=x
// pasa a /x sin recargar, conservando la categoría o el punto; vercel.json ya lo redirige en el servidor.
const zonaDelEnlace = ((): string => {
  const u = new URL(location.href);
  const vieja = u.searchParams.get('zona');
  if (vieja && vieja in CENTROS) {
    u.pathname = `/${vieja}`;
    u.searchParams.delete('zona');
    history.replaceState(null, '', u);
    return vieja;
  }
  if (vieja) {
    u.searchParams.delete('zona');
    history.replaceState(null, '', u);
  }
  return $('#album').dataset['zona'] ?? estado.zona;
})();
const leonida = zonaDelEnlace === 'leonida';
estado.zona = zonaDelEnlace;
const centroInicial = CENTROS[zonaDelEnlace] ?? CENTROS[estado.zona] ?? [-233.69, 234.12];
if (leonida) verTodo();
else verZona(centroInicial);

async function iniciar(): Promise<void> {
  vacio.hidden = false;
  vacio.innerHTML = '<p>Ordenando las láminas de Leonida.</p>';
  let datos: DatosCrudos;
  try {
    const r = await fetch(urlDatos);
    if (!r.ok) throw new Error(String(r.status));
    datos = (await r.json()) as DatosCrudos;
  } catch {
    vacio.innerHTML = `<p>No pudimos cargar los puntos. Revisa tu conexión y vuelve a intentar.</p>
      <button class="boton boton-secundario" type="button" id="reintentar-datos">${icono('arrow-clockwise')} Reintentar</button>`;
    $('#reintentar-datos').addEventListener('click', () => void iniciar(), { once: true });
    return;
  }
  prepararDatos(datos);
  dibujarRotulos(datos.rotulos ?? []);
  estado.encontrados = progreso.cargar(catalogo);
  // Con la copia hecha, se reemplaza lo ilegible por un progreso válido para no copiarlo en cada visita.
  if (progreso.respaldo) guardarProgreso();
  else pintarAvisoGuardado();
  const traido = await mudanza;
  if (traido) aplicarMudanza(traido);
  renderFuentes();

  const params = new URLSearchParams(location.search);
  const zonaInicial = zonaDelEnlace;
  const catInicial = params.get('cat');
  const puntoInicial = params.get('punto');
  if (zonaInicial && existeZona(zonaInicial)) estado.zona = zonaInicial;
  if (catInicial && existeCat(catInicial)) {
    estado.seccion = catInicial;
    estado.ocultos.delete(catPorId(catInicial).grupo);
  }
  sincronizarMarcadores();
  renderPagina();
  // Un enlace viejo (/?zona=x) se convirtió en /x sin recargar: el documento toma los datos de esa región.
  if (location.pathname !== '/') ponerMetadatos();
  const zona = zonaPorId(estado.zona);
  const igual = (a: [number, number], b: [number, number]): boolean =>
    Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;
  if (!leonida && !igual(zona.centro, centroInicial)) verZona(zona.centro);
  pintarLejania();
  if (puntoInicial && D.porId.has(resolver(puntoInicial))) elegir(puntoInicial, { enfocar: false });
  // Un enlace a una categoría la deja a la vista aunque esté más abajo en el índice.
  else if (estado.seccion) $opcional('.seccion.es-abierta')?.scrollIntoView({ block: 'start' });
}
void iniciar();
