// Dirección de las teselas en Cloudflare (D-05, D-23). Aparte de teselas.ts para que la página la use al compilar.
export const BASE_TESELAS = 'https://leonidario-teselas.paul-ayala023.workers.dev/v4/';

/**
 * "z/x/y" de las imágenes que existen, según inventario.json de la versión publicada. La copia va en
 * src/datos/inventario-teselas-<versión>.json; al subir una versión nueva de las teselas se cambian juntas
 * (pruebas/unidad/teselas-base.test.ts lo comprueba).
 */
export function leerInventario(datos: { niveles: Record<string, Record<string, number[]>> }): Set<string> {
  const todas = new Set<string>();
  for (const [z, columnas] of Object.entries(datos.niveles)) {
    for (const [x, filas] of Object.entries(columnas)) for (const y of filas) todas.add(`${z}/${x}/${y}`);
  }
  return todas;
}
