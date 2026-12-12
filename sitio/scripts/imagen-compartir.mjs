// Genera public/compartir.jpg (1200 × 630), la imagen que muestran redes y mensajería al compartir el enlace.
// Arma una página con Leaflet y las teselas publicadas (gtadb.org, CC BY 4.0, que lleva el crédito en la imagen) y
// le saca una captura con Playwright. Se corre a mano al cambiar el mapa o el texto:
//   node scripts/imagen-compartir.mjs
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const raiz = resolve(import.meta.dirname, '..');
const url = (p) => pathToFileURL(join(raiz, p)).href;
const BASE = 'https://leonidario-teselas.paul-ayala023.workers.dev/v4/';

const html = `<!doctype html><html lang="es"><head><meta charset="utf-8">
<link rel="stylesheet" href="${url('node_modules/leaflet/dist/leaflet.css')}">
<style>
@font-face { font-family: 'Cond'; src: url('${url('src/fuentes/sofia-sans-extra-condensed-v6-latin.woff2')}'); font-weight: 100 900; }
@font-face { font-family: 'Texto'; src: url('${url('src/fuentes/sofia-sans-v20-latin.woff2')}'); font-weight: 100 900; }
html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #2f90b0; }
#mapa { position: absolute; inset: 0; background: #2f90b0; }
.panel { position: absolute; left: 0; top: 0; bottom: 0; width: 470px; z-index: 1000; background: #ffffff;
  padding: 64px 56px 44px; box-sizing: border-box; display: flex; flex-direction: column; color: #14181c;
  border-right: 10px solid #c43a25; }
h1 { font: 800 96px/0.9 'Cond'; margin: 0; letter-spacing: -1px; text-transform: uppercase; }
.sub { font: 700 34px/1.1 'Cond'; margin: 18px 0 0; text-transform: uppercase; color: #c43a25; }
.txt { font: 500 25px/1.35 'Texto'; margin: 26px 0 0; color: #47515b; }
.credito { margin-top: auto; font: 500 15px/1.4 'Texto'; color: #5c6670; }
</style></head><body>
<div id="mapa"></div>
<div class="panel">
  <h1>Leonidario</h1>
  <p class="sub">Mapa de GTA 6 en español</p>
  <p class="txt">Marca lo que ya encontraste y mira lo que te falta en cada zona de Leonida.</p>
  <p class="credito">Mapa: Rockstar Games, teselas de gtadb.org (CC BY 4.0). Sitio de fans no oficial.</p>
</div>
<script src="${url('node_modules/leaflet/dist/leaflet.js')}"></script>
<script>
const CAL = { ax: 0.7200007934700862, bx: -123.61465168388148, ay: 0.7270032539678729, by: -125.77362746627247 };
const crs = L.extend({}, L.CRS.Simple, {
  transformation: new L.Transformation(1 / CAL.ax, -CAL.bx / CAL.ax, -1 / CAL.ay, -CAL.by / CAL.ay),
});
const mapa = L.map('mapa', { crs, zoomControl: false, attributionControl: false, zoomSnap: 0 });
const capa = L.tileLayer('${BASE}{z}/{x}/{y}.webp', { tileSize: 1024, maxNativeZoom: 6, maxZoom: 7, noWrap: true });
let pendientes = 0;
capa.on('tileloadstart', () => pendientes++);
capa.on('tileload tileerror', () => { if (--pendientes === 0) setTimeout(() => (window.listo = true), 300); });
capa.addTo(mapa);
// Vice City, corrido a la derecha para que el panel no la tape.
mapa.setView([-232, 226], 2.1);
mapa.panBy([-235, 0], { animate: false });
</script></body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'compartir-'));
const pagina = join(dir, 'compartir.html');
writeFileSync(pagina, html);
const navegador = await chromium.launch();
const p = await navegador.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto(pathToFileURL(pagina).href);
await p.waitForFunction(() => globalThis.listo === true, null, { timeout: 60000 });
await p.evaluate(() => globalThis.document.fonts.ready);
await p.screenshot({ path: join(raiz, 'public/compartir.jpg'), type: 'jpeg', quality: 82 });
await navegador.close();
console.log('public/compartir.jpg');
