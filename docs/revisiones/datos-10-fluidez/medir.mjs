// Mide la fluidez del mapa: un recorrido fijo de zoom con la rueda y arrastres, después de otro igual sin medir
// (así las teselas ya están en caché y se mide el dibujo, no la red).
// Uso: node medir.mjs <node_modules de sitio> [corridas]
// Variables: URL_MAPA (por omisión producción), PERFIL=movil|escritorio, CPU=4 (factor de freno de la CPU),
// EXPS="nombre=exp1+exp2;otro=" para comparar variantes del parche experimento.patch (?exp=...).
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { chromium } = require('@playwright/test');
const CORRIDAS = Number(process.argv[3] ?? 3);
const URL = process.env.URL_MAPA ?? 'https://leonidario.app/';

const VARIANTES = {
  base: { css: '' },
  'sin-anim-pilas': {
    css: '.leaflet-cluster-anim .leaflet-marker-icon{transition:none!important}',
  },
  'sin-sombras': {
    css: '.lamina--mini,.pila,.pila::before,.pila::after{box-shadow:none!important;transition:none!important}',
  },
  'pilas-planas': { css: '.pila::before,.pila::after{display:none!important}' },
  'sin-pines': { css: '.leaflet-marker-pane{display:none!important}' },
  'sin-teselas': { css: '.leaflet-tile-pane{display:none!important}' },
  oscuro: { tema: 'oscuro' },
};
// EXPS="nombre=exp1+exp2;otro=exp3": variantes por parámetro ?exp= del build de experimento.
if (process.env.EXPS) {
  for (const k of Object.keys(VARIANTES)) delete VARIANTES[k];
  for (const par of process.env.EXPS.split(';')) {
    const [n, e = ''] = par.split('=');
    VARIANTES[n] = { exp: e.split('+').filter(Boolean).join(',') };
  }
}

async function recorrido(page) {
  const { width, height } = page.viewportSize();
  const cx = width / 2,
    cy = height * 0.35;
  await page.mouse.move(cx, cy);
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(700);
  }
  for (const [dx, dy] of [[-250, 0], [0, -200], [250, 120], [0, 150]]) {
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + dx, cy + dy, { steps: 20 });
    await page.mouse.up();
    await page.waitForTimeout(500);
  }
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(700);
  }
}

async function correr(nombre, v) {
  const browser = await chromium.launch();
  const movil = (process.env.PERFIL ?? 'movil') === 'movil';
  const ctx = await browser.newContext(movil
    ? { viewport: { width: 412, height: 860 }, deviceScaleFactor: 2.625, bypassCSP: true,
        userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' }
    : { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, bypassCSP: true });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await page.goto(v.exp ? `${URL}?exp=${v.exp}` : URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  if (v.css) await page.addStyleTag({ content: v.css });
  if (v.tema) await page.evaluate((t) => (document.documentElement.dataset.tema = t), v.tema);
  // Calentar: un recorrido sin medir para que las teselas queden en caché (se mide el dibujo, no la red).
  await recorrido(page);
  await page.waitForTimeout(1000);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.CPU ?? 4) });
  await page.evaluate(() => {
    window.__f = [];
    window.__lt = [];
    let t0 = performance.now();
    const loop = (t) => {
      window.__f.push(t - t0);
      t0 = t;
      if (!window.__stop) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(e.duration))).observe({
      type: 'longtask',
      buffered: false,
    });
  });
  await recorrido(page);
  const r = await page.evaluate(() => {
    window.__stop = true;
    return { f: window.__f.slice(1), lt: window.__lt };
  });
  await browser.close();
  const f = r.f.sort((a, b) => a - b);
  const q = (p) => f[Math.floor(p * (f.length - 1))];
  const dur = f.reduce((a, b) => a + b, 0);
  return {
    fps: (1000 * f.length) / dur,
    p50: q(0.5),
    p95: q(0.95),
    lentos: (100 * f.filter((x) => x > 50).length) / f.length,
    lt: r.lt.reduce((a, b) => a + b, 0),
    ltMax: Math.max(0, ...r.lt),
  };
}

const solo = process.argv[4]?.split(',');
for (const [nombre, v] of Object.entries(VARIANTES)) {
  if (solo && !solo.includes(nombre)) continue;
  const res = [];
  for (let i = 0; i < CORRIDAS; i++) res.push(await correr(nombre, v));
  const med = (k) => res.map((x) => x[k]).sort((a, b) => a - b)[Math.floor(res.length / 2)];
  console.log(
    `${nombre.padEnd(22)} FPS ${med('fps').toFixed(0).padStart(3)} | cuadro p50 ${med('p50').toFixed(0).padStart(4)} ms | p95 ${med('p95').toFixed(0).padStart(4)} ms | >50ms ${med('lentos').toFixed(1).padStart(5)}% | tareas largas ${med('lt').toFixed(0).padStart(5)} ms (máx ${med('ltMax').toFixed(0)})`,
  );
}
