import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BASE_TESELAS, leerInventario } from '../../src/visor/teselas-base';

// El inventario de las teselas va dentro del JavaScript (rendimiento, 10 dic 2026): tiene que ser el de la versión
// que sirve Cloudflare, o el mapa pediría imágenes que no existen o dejaría huecos como si fueran mar.
describe('inventario de teselas', () => {
  const version = BASE_TESELAS.match(/\/(v\d+)\/$/)?.[1];
  const archivos = readdirSync(new URL('../../src/datos/', import.meta.url)).filter((f) =>
    f.startsWith('inventario-teselas-'),
  );

  it('hay una sola copia y es la de la versión de BASE_TESELAS', () => {
    expect(version).toBeTruthy();
    expect(archivos).toEqual([`inventario-teselas-${version}.json`]);
  });

  it('lista las imágenes por nivel, con la vista inicial del teléfono incluida', () => {
    const datos = JSON.parse(readFileSync(new URL(`../../src/datos/${archivos[0]}`, import.meta.url), 'utf8'));
    const todas = leerInventario(datos);
    expect(todas.has('0/0/0')).toBe(true);
    for (const t of ['2/1/1', '2/2/1', '2/1/2', '2/2/2']) expect(todas.has(t)).toBe(true);
    expect(todas.has('2/9/9')).toBe(false);
  });
});
