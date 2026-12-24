// Tile address on Cloudflare (D-05, D-23). Kept apart from base-tiles-layer.ts so the page can use it at build time.
export const TILES_BASE_URL = 'https://leonidario-teselas.paul-ayala023.workers.dev/v5/';

/**
 * "z/x/y" of the images that exist, according to inventario.json of the published version. The copy lives in
 * src/data/inventario-teselas-<version>.json; when a new tiles version is uploaded both change together
 * (tests/unit/tiles-inventory.test.ts checks it).
 */
export function parseTilesInventory(inventory: { niveles: Record<string, Record<string, number[]>> }): Set<string> {
  const existingTiles = new Set<string>();
  for (const [zoom, columns] of Object.entries(inventory.niveles)) {
    for (const [column, rows] of Object.entries(columns)) {
      for (const row of rows) existingTiles.add(`${zoom}/${column}/${row}`);
    }
  }
  return existingTiles;
}
