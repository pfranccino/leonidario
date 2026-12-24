import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseTilesInventory, TILES_BASE_URL } from '../../src/viewer/data/tiles-inventory';

// The tiles inventory ships inside the JavaScript (performance, 10 Dec 2026): it must be the one for the version
// Cloudflare serves, or the map would request images that do not exist or leave gaps as if they were sea.
describe('tiles inventory', () => {
  const tilesVersion = TILES_BASE_URL.match(/\/(v\d+)\/$/)?.[1];
  const inventoryFiles = readdirSync(new URL('../../src/data/', import.meta.url)).filter((fileName) =>
    fileName.startsWith('inventario-teselas-'),
  );

  it("there is a single copy and it is TILES_BASE_URL's version", () => {
    expect(tilesVersion).toBeTruthy();
    expect(inventoryFiles).toEqual([`inventario-teselas-${tilesVersion}.json`]);
  });

  it("lists the images per level, including the phone's initial view", () => {
    const inventory = JSON.parse(readFileSync(new URL(`../../src/data/${inventoryFiles[0]}`, import.meta.url), 'utf8'));
    const existingTiles = parseTilesInventory(inventory);
    expect(existingTiles.has('0/0/0')).toBe(true);
    for (const tile of ['2/3/3', '2/4/3', '2/3/4', '2/4/4']) expect(existingTiles.has(tile)).toBe(true);
    expect(existingTiles.has('2/9/9')).toBe(false);
  });
});
