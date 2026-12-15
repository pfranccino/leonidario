// Generates public/compartir.jpg (1200 × 630), the image social networks and messaging apps show when the link is
// shared. It builds a page with Leaflet and the published tiles (gtadb.org, CC BY 4.0, credited in the image) and
// screenshots it with Playwright. Run it by hand when the map or the text changes:
//   node scripts/build-share-image.mjs
// The image text is user-facing, so it stays in Spanish.
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const siteRoot = resolve(import.meta.dirname, '..');
const fileUrl = (relativePath) => pathToFileURL(join(siteRoot, relativePath)).href;
const TILES_BASE_URL = 'https://leonidario-teselas.paul-ayala023.workers.dev/v4/';
const IMAGE_WIDTH = 1200;
const IMAGE_HEIGHT = 630;
const TILES_LOAD_TIMEOUT_MS = 60000;

const pageHtml = `<!doctype html><html lang="es"><head><meta charset="utf-8">
<link rel="stylesheet" href="${fileUrl('node_modules/leaflet/dist/leaflet.css')}">
<style>
@font-face { font-family: 'Cond'; src: url('${fileUrl('src/fonts/sofia-sans-extra-condensed-v6-latin.woff2')}'); font-weight: 100 900; }
@font-face { font-family: 'Texto'; src: url('${fileUrl('src/fonts/sofia-sans-v20-latin.woff2')}'); font-weight: 100 900; }
html, body { margin: 0; width: ${IMAGE_WIDTH}px; height: ${IMAGE_HEIGHT}px; overflow: hidden; background: #2f90b0; }
#map { position: absolute; inset: 0; background: #2f90b0; }
.panel { position: absolute; left: 0; top: 0; bottom: 0; width: 470px; z-index: 1000; background: #ffffff;
  padding: 64px 56px 44px; box-sizing: border-box; display: flex; flex-direction: column; color: #14181c;
  border-right: 10px solid #c43a25; }
h1 { font: 800 96px/0.9 'Cond'; margin: 0; letter-spacing: -1px; text-transform: uppercase; }
.subtitle { font: 700 34px/1.1 'Cond'; margin: 18px 0 0; text-transform: uppercase; color: #c43a25; }
.body-text { font: 500 25px/1.35 'Texto'; margin: 26px 0 0; color: #47515b; }
.credit { margin-top: auto; font: 500 15px/1.4 'Texto'; color: #5c6670; }
</style></head><body>
<div id="map"></div>
<div class="panel">
  <h1>Leonidario</h1>
  <p class="subtitle">Mapa de GTA 6 en español</p>
  <p class="body-text">Marca lo que ya encontraste y mira lo que te falta en cada zona de Leonida.</p>
  <p class="credit">Mapa: Rockstar Games, teselas de gtadb.org (CC BY 4.0). Sitio de fans no oficial.</p>
</div>
<script src="${fileUrl('node_modules/leaflet/dist/leaflet.js')}"></script>
<script>
const CALIBRATION = { ax: 0.7200007934700862, bx: -123.61465168388148, ay: 0.7270032539678729, by: -125.77362746627247 };
const gameCoordinateSystem = L.extend({}, L.CRS.Simple, {
  transformation: new L.Transformation(1 / CALIBRATION.ax, -CALIBRATION.bx / CALIBRATION.ax, -1 / CALIBRATION.ay, -CALIBRATION.by / CALIBRATION.ay),
});
const leafletMap = L.map('map', { crs: gameCoordinateSystem, zoomControl: false, attributionControl: false, zoomSnap: 0 });
const tilesLayer = L.tileLayer('${TILES_BASE_URL}{z}/{x}/{y}.webp', { tileSize: 1024, maxNativeZoom: 6, maxZoom: 7, noWrap: true });
let pendingTileCount = 0;
tilesLayer.on('tileloadstart', () => pendingTileCount++);
tilesLayer.on('tileload tileerror', () => { if (--pendingTileCount === 0) setTimeout(() => (window.tilesReady = true), 300); });
tilesLayer.addTo(leafletMap);
// Vice City, shifted right so the panel does not cover it.
leafletMap.setView([-232, 226], 2.1);
leafletMap.panBy([-235, 0], { animate: false });
</script></body></html>`;

const temporaryFolder = mkdtempSync(join(tmpdir(), 'compartir-'));
const pagePath = join(temporaryFolder, 'compartir.html');
writeFileSync(pagePath, pageHtml);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: IMAGE_WIDTH, height: IMAGE_HEIGHT } });
await page.goto(pathToFileURL(pagePath).href);
await page.waitForFunction(() => globalThis.tilesReady === true, null, { timeout: TILES_LOAD_TIMEOUT_MS });
await page.evaluate(() => globalThis.document.fonts.ready);
await page.screenshot({ path: join(siteRoot, 'public/compartir.jpg'), type: 'jpeg', quality: 82 });
await browser.close();
console.log('public/compartir.jpg');
