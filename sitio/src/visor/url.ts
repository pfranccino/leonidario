import { estado } from './estado';

/** La dirección refleja la vista: la página de la zona (/vice-city, ...) y el punto abierto o la categoría. */
export function actualizarURL(): void {
  const u = new URL(location.href);
  u.pathname = `/${estado.zona}`;
  u.search = '';
  if (estado.punto) u.searchParams.set('punto', estado.punto);
  else if (estado.seccion) u.searchParams.set('cat', estado.seccion);
  history.replaceState(null, '', u);
}
