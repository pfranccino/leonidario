// Carga de la página en un celular de laboratorio: red "4G lento" (Lighthouse: 1,6 Mbps, 150 ms) y CPU ×4.
// Mide cuándo llegan los puntos, cuándo aparece la lista de pendientes y los primeros pines, y las tareas largas.
// Uso: node medir-carga.mjs <ruta a sitio/> <url viejo> <url nuevo> <vueltas> <salida.jsonl>
import { createRequire } from 'node:module';
import { appendFileSync } from 'node:fs';
const [sitio, urlViejo, urlNuevo, vueltas, salida] = process.argv.slice(2);
const { chromium, devices } = createRequire(sitio + '/package.json')('@playwright/test');
const navegador = await chromium.launch();
async function medir(nombre, url) {
  const ctx = await navegador.newContext({ ...devices['Pixel 7'] });
  const page = await ctx.newPage();
  await page.route(/workers\.dev/, (r) => r.abort());
  await page.route(/_vercel\/insights/, (r) => r.fulfill({ status: 204, body: '' }));
  await page.addInitScript(() => {
    const w = window;
    w.__largas = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__largas.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
    w.__t = {};
    const mirar = () => {
      const t = performance.now();
      if (!w.__t.pines && document.querySelector('.leaflet-marker-icon')) w.__t.pines = t;
      if (!w.__t.lista && document.querySelector('#faltan-lista .casillero')) w.__t.lista = t;
      if (!(w.__t.pines && w.__t.lista)) requestAnimationFrame(mirar);
    };
    requestAnimationFrame(mirar);
  });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__t.pines && window.__t.lista, null, { timeout: 120000, polling: 100 });
  await page.waitForTimeout(3000);
  const r = await page.evaluate(() => {
    const json = performance.getEntriesByType('resource').find((e) => /leonida.*\.json/.test(e.name));
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null;
    const largas = window.__largas;
    return {
      jsonFin: json ? Math.round(json.responseEnd) : null,
      jsonKB: json ? Math.round(json.transferSize / 1024) : null,
      fcp: fcp && Math.round(fcp),
      lista: Math.round(window.__t.lista),
      pines: Math.round(window.__t.pines),
      tareaMax: Math.round(Math.max(0, ...largas.map((x) => x[1]))),
      tbt: Math.round(largas.reduce((s, x) => s + Math.max(0, x[1] - 50), 0)),
    };
  });
  await ctx.close();
  const fila = { version: nombre, ...r };
  appendFileSync(salida, JSON.stringify(fila) + '\n');
  console.log(JSON.stringify(fila));
}
for (let i = 0; i < Number(vueltas); i++) {
  for (const [n, u] of i % 2 ? [['nuevo', urlNuevo], ['viejo', urlViejo]] : [['viejo', urlViejo], ['nuevo', urlNuevo]]) await medir(n, u);
}
await navegador.close();
