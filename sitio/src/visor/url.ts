import { estado } from './estado';

/** La dirección refleja la vista: el punto abierto, o la zona y la categoría. */
export function actualizarURL(): void {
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
