// Memoria tras 50 ciclos de uso (revisión Codex 10, N5; meta de docs/etapa2-visor.md: crecimiento retenido ≤10 MiB,
// sin tendencia continua). Un ciclo: acercar, arrastrar, alejar, ocultar y mostrar un grupo, abrir la ficha del primer
// pendiente y cerrarla con Escape. Calienta 5 ciclos, recolecta basura y mide; mide otra vez cada 10 ciclos.
// Uso: node memoria.mjs <node_modules de sitio> ; COMPILACIONES="nombre=url;..."
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { chromium } = require('@playwright/test');
const COMPILACIONES = (process.env.COMPILACIONES ?? 'base=http://localhost:4321/').split(';').map((p) => {
  const i = p.indexOf('=');
  return [p.slice(0, i), p.slice(i + 1)];
});
const gancho = () => {
  let real;
  Object.defineProperty(window, 'L', { configurable: true, get: () => real, set: (v) => { real = v; v.Map.addInitHook(function () { window.__mapa = this; }); } });
};
const b = await chromium.launch();
for (const [nombre, url] of COMPILACIONES) {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  await ctx.addInitScript(gancho);
  const p = await ctx.newPage();
  const errores = [];
  p.on('pageerror', (e) => errores.push(String(e)));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Performance.enable');
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__mapa && document.querySelector('#faltan-lista .casillero'));
  await p.waitForTimeout(1500);
  const grupo = await p.locator('.filtro[aria-pressed="true"]').first().getAttribute('data-grupo');
  const ciclo = async () => {
    await p.evaluate(() => new Promise((ok) => { const m = window.__mapa; m.once('zoomend', ok); m.setZoom(m.getZoom() + 1); }));
    await p.evaluate(() => new Promise((ok) => { const m = window.__mapa; m.once('moveend', ok); m.panBy([300, 120], { duration: 0.3 }); }));
    await p.evaluate(() => new Promise((ok) => { const m = window.__mapa; m.once('moveend', ok); m.panBy([-300, -120], { duration: 0.3 }); }));
    await p.evaluate(() => new Promise((ok) => { const m = window.__mapa; m.once('zoomend', ok); m.setZoom(m.getZoom() - 1); }));
    await p.locator(`.filtro[data-grupo="${grupo}"]`).click();
    await p.locator(`.filtro[data-grupo="${grupo}"]`).click();
    await p.locator('#faltan-lista .casillero').first().click();
    await p.waitForTimeout(400);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(400);
  };
  const medir = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    await p.waitForTimeout(300);
    await cdp.send('HeapProfiler.collectGarbage');
    const { metrics } = await cdp.send('Performance.getMetrics');
    const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
    return { heap: m.JSHeapUsedSize / 2 ** 20, nodos: m.Nodes, listeners: m.JSEventListeners };
  };
  for (let i = 0; i < 5; i++) await ciclo();
  const serie = [await medir()];
  for (let i = 1; i <= 50; i++) {
    await ciclo();
    if (i % 10 === 0) serie.push(await medir());
  }
  const f = (x) => x.toFixed(1);
  console.log(`### ${nombre}${errores.length ? ' (errores: ' + errores.length + ')' : ''}`);
  console.log(`  memoria JS (MiB) tras 0,10..50 ciclos: ${serie.map((s) => f(s.heap)).join(' · ')}  → crecimiento ${f(serie.at(-1).heap - serie[0].heap)} MiB`);
  console.log(`  nodos del DOM: ${serie.map((s) => s.nodos).join(' · ')}`);
  console.log(`  listeners: ${serie.map((s) => s.listeners).join(' · ')}`);
  await ctx.close();
}
await b.close();
