import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { prepararDatos, resolver, type Datos, type DatosCrudos } from '../../src/visor/datos';
import { decodificarMudanza } from '../../src/visor/mudanza';
import { dentroDe, indiceZonaEn } from '../../src/visor/zonas';

const crudos = JSON.parse(
  readFileSync(new URL('../../src/datos/leonida.json', import.meta.url), 'utf8'),
) as DatosCrudos;
const vacio = (): Datos => ({
  zonas: [],
  grupos: [],
  categorias: [],
  fuentes: [],
  poligonos: [],
  alias: {},
  puntos: [],
  porId: new Map(),
  porZonaCat: new Map(),
});

describe('datos', () => {
  const d = prepararDatos(crudos, vacio());

  it('arma un punto por fila, con ids únicos', () => {
    expect(d.puntos.length).toBe(crudos.puntos.length);
    expect(d.porId.size).toBe(d.puntos.length);
  });

  it('agrupa por zona y categoría sin perder puntos, y Leonida los reúne a todos', () => {
    const contar = (deLeonida: boolean): number =>
      [...d.porZonaCat.entries()]
        .filter(([clave]) => clave.startsWith('leonida|') === deLeonida)
        .reduce((n, [, l]) => n + l.length, 0);
    expect(contar(false)).toBe(d.puntos.length);
    expect(contar(true)).toBe(d.puntos.length);
  });

  it('trae las categorías de doblones y ropa, y marca lo que es solo de la Ultimate Edition (fuentes del 12 dic)', () => {
    for (const cat of ['doblones', 'ropa']) expect(d.puntos.filter((p) => p.cat === cat).length).toBeGreaterThan(50);
    const ultimate = d.puntos.filter((p) => p.ultimate);
    expect(ultimate.length).toBeGreaterThan(0);
    expect(ultimate.length).toBeLessThan(100);
  });

  it('un punto que la fuente retiró por reemplazo lleva al que quedó', () => {
    // "A clothing pickup, not a clothes shop (#157); now clothing-pickups-9071"
    expect(resolver('clothing-071', d.alias)).toBe('clothing-pickups-9071');
    expect(d.porId.get('clothing-pickups-9071')?.cat).toBe('ropa');
  });

  it('un alias publicado alguna vez sigue sirviendo mientras su destino exista (mapa/alias-historicos.json)', () => {
    const historicos = JSON.parse(
      readFileSync(new URL('../../../mapa/alias-historicos.json', import.meta.url), 'utf8'),
    ) as Record<string, string>;
    expect(Object.keys(historicos).length).toBeGreaterThan(300);
    for (const [viejo, destino] of Object.entries(historicos)) {
      if (d.porId.has(viejo)) continue; // hoy es un punto
      const final = resolver(destino, d.alias);
      if (d.porId.has(final)) expect(resolver(viejo, d.alias)).toBe(final);
    }
    // Casos de la revisión Codex 12: reemplazos con id L mayúscula y alias que la importación ya no deduce.
    expect(resolver('L3197', d.alias)).toBe('L679');
    expect(resolver('L3957', d.alias)).toBe('fence-008');
  });

  it('la cercanía sola no une lugares distintos', () => {
    for (const id of ['L91', 'L1716', 'L2245']) expect(d.porId.has(id)).toBe(true);
  });

  it('los alias llevan a puntos que existen', () => {
    for (const viejo of Object.keys(d.alias)) expect(d.porId.has(resolver(viejo, d.alias))).toBe(true);
  });

  it('la zona que calcula el mapa coincide con la que asignó el importador', () => {
    const distintos = d.puntos.filter(
      (p) => d.zonas[indiceZonaEn(p.latlng[0], p.latlng[1], d.poligonos)]?.id !== p.zona,
    );
    expect(distintos.map((p) => p.id)).toEqual([]);
  });
});

describe('zonas', () => {
  const cuadrado: [number, number][] = [
    [0, 0],
    [0, 10],
    [10, 10],
    [10, 0],
  ];
  it('distingue dentro y fuera', () => {
    expect(dentroDe(5, 5, cuadrado)).toBe(true);
    expect(dentroDe(15, 5, cuadrado)).toBe(false);
  });
  it('fuera de todo polígono elige el del vértice más cercano', () => {
    const lejos: [number, number][] = cuadrado.map(([a, b]) => [a + 100, b + 100]);
    expect(indiceZonaEn(-3, -3, [lejos, cuadrado])).toBe(1);
  });
});

describe('mudanza', () => {
  it('lee el formato plano', async () => {
    const m = await decodificarMudanza(
      `#traer=j.${encodeURIComponent(JSON.stringify({ e: ['a', 3], t: 'oscuro', m: 'x' }))}`,
    );
    expect(m).toEqual({ ids: ['a'], tema: 'oscuro', misiones: null });
  });

  it('lee el formato comprimido', async () => {
    const texto = JSON.stringify({ e: ['a', 'b'], m: 'visibles' });
    const buf = await new Response(
      new Blob([texto]).stream().pipeThrough(new CompressionStream('deflate-raw')),
    ).arrayBuffer();
    const b64 = Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(await decodificarMudanza(`#traer=z.${b64}`)).toEqual({ ids: ['a', 'b'], tema: null, misiones: 'visibles' });
  });

  it('un fragmento roto avisa la falla sin traer nada', async () => {
    expect(await decodificarMudanza('#traer=z.@@@')).toEqual({ ids: [], fallo: true });
  });

  it('otro fragmento no es una mudanza', async () => {
    expect(await decodificarMudanza('#acerca')).toBeNull();
  });
});
