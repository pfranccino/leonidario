// Medidor de fluidez, segunda versión (correcciones de la revisión Codex 10, vuelta 1).
// - Celular: gestos táctiles sintetizados por Chrome (pellizco y arrastre), con isMobile y hasTouch.
// - Escritorio: rueda y arrastres del mouse con tiempos fijos.
// - Calienta la caché, recarga y espera a que el visor esté listo: todas las corridas empiezan en la misma vista.
// - Mide solo dentro de las ventanas de cada gesto (el gesto y lo que tarda el mapa en asentarse después).
// - Guarda cada corrida (JSON por línea) y resume con la mediana y el peor caso, con decimales.
// Uso: node medir2.mjs <node_modules de sitio> <salida.jsonl>
// Variables: URL_MAPA, PERFIL=movil|escritorio, CPU (factor de freno), CORRIDAS (5), VARIANTES="nombre=exp1+exp2;otro="
// Cada variante agrega `ver` a ?exp=, que expone el mapa en window.__mapa para leer centro y zoom.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { chromium } = require('@playwright/test');
const SALIDA = process.argv[3];
const URL = process.env.URL_MAPA ?? 'http://localhost:4321/';
const PERFIL = process.env.PERFIL ?? 'movil';
const CPU = Number(process.env.CPU ?? (PERFIL === 'movil' ? 4 : 1));
const CORRIDAS = Number(process.env.CORRIDAS ?? 5);
const VARIANTES = (process.env.VARIANTES ?? 'base=').split(';').map((par) => {
  const [n, e = ''] = par.split('=');
  return { nombre: n, exp: ['ver', ...e.split('+').filter(Boolean)].join(',') };
});
const ASENTAR = 700; // ms después de cada gesto que siguen contando (moveend, pilas, teselas)
const UA_ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const contexto = (browser) =>
  browser.newContext(
    PERFIL === 'movil'
      ? { viewport: { width: 412, height: 860 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: UA_ANDROID, bypassCSP: true }
      : { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, bypassCSP: true },
  );

async function listo(page) {
  await page.waitForFunction(
    () =>
      window.__mapa &&
      document.querySelectorAll('.leaflet-marker-icon').length > 0 &&
      /de \d/.test(document.querySelector('#contador-total')?.textContent ?? ''),
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1200);
}

// Centro del área del mapa que se ve (en el celular, la hoja tapa la parte de abajo).
async function centroUtil(page) {
  return page.evaluate(() => {
    const m = document.querySelector('#mapa').getBoundingClientRect();
    const hoja = document.querySelector('.album');
    const tapa = matchMedia('(min-width: 960px)').matches ? 0 : Math.max(0, m.bottom - hoja.getBoundingClientRect().top);
    return { x: m.left + m.width / 2, y: m.top + (m.height - tapa) / 2, w: m.width, h: m.height - tapa };
  });
}

async function gesto(page, marcar, fn) {
  await marcar('ini');
  await fn();
  await page.waitForTimeout(ASENTAR);
  await marcar('fin');
}

async function recorrido(page, cdp, marcar = async () => {}) {
  const c = await centroUtil(page);
  const control = async (et) =>
    page.evaluate((et) => {
      const m = window.__mapa;
      const ce = m.getCenter();
      (window.__control ??= []).push({ et, z: +m.getZoom().toFixed(2), lat: +ce.lat.toFixed(2), lng: +ce.lng.toFixed(2) });
    }, et);
  if (PERFIL === 'movil') {
    const pellizco = (escala) =>
      cdp.send('Input.synthesizePinchGesture', { x: c.x, y: c.y, scaleFactor: escala, relativeSpeed: 600, gestureSourceType: 'touch' });
    // Arrastre táctil con eventos de toque y tiempos fijos (16 ms por paso). Con inercia, suelta en movimiento.
    const arrastre = async (dx, dy, inercia = false) => {
      const toque = (type, x, y) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
      const pasos = inercia ? 12 : 30;
      await toque('touchStart', c.x, c.y);
      for (let i = 1; i <= pasos; i++) {
        await toque('touchMove', c.x + (dx * i) / pasos, c.y + (dy * i) / pasos);
        await page.waitForTimeout(16);
      }
      if (!inercia) await page.waitForTimeout(120);
      await toque('touchEnd', 0, 0);
    };
    for (let i = 0; i < 3; i++) await gesto(page, marcar, () => pellizco(1.6));
    await control('acercado');
    for (const [dx, dy, f] of [[-180, 0, false], [0, -150, false], [200, 120, true], [-0.9 * c.w, 0, false]])
      await gesto(page, marcar, () => arrastre(dx, dy, f));
    await control('arrastrado');
    for (let i = 0; i < 3; i++) await gesto(page, marcar, () => pellizco(0.62));
    await control('alejado');
  } else {
    await page.mouse.move(c.x, c.y);
    const rueda = async (d) => {
      await page.mouse.move(c.x, c.y);
      await page.mouse.wheel(0, d);
    };
    const arrastre = async (dx, dy, pasos = 30, soltarRapido = false) => {
      await page.mouse.move(c.x, c.y);
      await page.mouse.down();
      for (let i = 1; i <= pasos; i++) {
        await page.mouse.move(c.x + (dx * i) / pasos, c.y + (dy * i) / pasos);
        await page.waitForTimeout(16);
      }
      if (!soltarRapido) await page.waitForTimeout(120); // sin inercia
      await page.mouse.up();
    };
    for (let i = 0; i < 4; i++) await gesto(page, marcar, () => rueda(-100));
    await control('acercado');
    for (const [dx, dy, r] of [[-250, 0, false], [0, -200, false], [250, 120, true], [-1.1 * c.w, 0, false]])
      await gesto(page, marcar, () => arrastre(dx, dy, 30, r));
    await control('arrastrado');
    for (let i = 0; i < 4; i++) await gesto(page, marcar, () => rueda(100));
    await control('alejado');
  }
}

async function corrida(v) {
  const browser = await chromium.launch();
  const ctx = await contexto(browser);
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  const cdp = await ctx.newCDPSession(page);
  const url = `${URL}?exp=${v.exp}`;
  await page.goto(url, { waitUntil: 'load' });
  await listo(page);
  await recorrido(page, cdp); // calentar la caché HTTP de teselas y datos
  await page.reload({ waitUntil: 'load' });
  await listo(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await page.evaluate(() => {
    window.__f = [];
    window.__ven = [];
    window.__loaf = [];
    window.__lt = [];
    window.__control = [];
    const loop = (t) => {
      window.__f.push(t);
      if (!window.__stop) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    new PerformanceObserver((l) => l.getEntries().forEach((e) => {
      window.__loaf.push([e.startTime, e.duration, e.blockingDuration]);
      if (e.duration > 80) (window.__loafDet ??= []).push({ t: e.startTime, dur: Math.round(e.duration), render: Math.round(e.startTime + e.duration - e.renderStart), estilo: Math.round(e.startTime + e.duration - e.styleAndLayoutStart), gesto: window.__ven.length, scripts: e.scripts.map((x) => `${x.invoker} ${x.sourceFunctionName || ''} ${Math.round(x.duration)}ms forzado ${Math.round(x.forcedStyleAndLayoutDuration)}ms`) });
    })).observe({ type: "long-animation-frame" });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push([e.startTime, e.duration]))).observe({ type: 'longtask' });
  });
  const marcar = (tipo) => page.evaluate((tipo) => window.__ven.push([tipo, performance.now()]), tipo);
  await recorrido(page, cdp, marcar);
  const r = await page.evaluate(() => {
    window.__stop = true;
    return { f: window.__f, ven: window.__ven, loaf: window.__loaf, lt: window.__lt, control: window.__control, det: window.__loafDet ?? [] };
  });
  await browser.close();

  // Ventanas [ini, fin] de cada gesto.
  const ventanas = [];
  for (let i = 0; i < r.ven.length; i += 2) ventanas.push([r.ven[i][1], r.ven[i + 1][1]]);
  const dentro = (t) => ventanas.some(([a, b]) => t >= a && t <= b);
  const intervalos = [];
  for (let i = 1; i < r.f.length; i++) if (dentro(r.f[i])) intervalos.push(r.f[i] - r.f[i - 1]);
  const activo = ventanas.reduce((s, [a, b]) => s + (b - a), 0);
  const ord = [...intervalos].sort((a, b) => a - b);
  const q = (p) => ord[Math.min(ord.length - 1, Math.floor(p * ord.length))];
  const loaf = r.loaf.filter(([t]) => dentro(t));
  const lt = r.lt.filter(([t]) => dentro(t));
  const fps = (1000 * intervalos.length) / intervalos.reduce((a, b) => a + b, 0);
  const res = {
    variante: v.nombre,
    perfil: PERFIL,
    cpu: CPU,
    activo_ms: Math.round(activo),
    cuadros: intervalos.length,
    fps: +fps.toFixed(1),
    p95_ms: +q(0.95).toFixed(1),
    max_intervalo_ms: +Math.max(...intervalos).toFixed(1),
    loaf_max_ms: +Math.max(0, ...loaf.map((x) => x[1])).toFixed(1),
    loaf_mas_100: loaf.filter((x) => x[1] > 100).length,
    longtask_max_ms: +Math.max(0, ...lt.map((x) => x[1])).toFixed(1),
    longtask_total_ms: Math.round(lt.reduce((s, x) => s + x[1], 0)),
    control: r.control,
    errores,
    det: r.det,
  };
  res.cumple = res.fps >= 50 && res.p95_ms <= 33.4 && res.max_intervalo_ms <= 100;
  return res;
}

const todos = [];
for (let i = 0; i < CORRIDAS; i++) {
  // Orden alternado: cada corrida empieza por una variante distinta.
  const orden = VARIANTES.map((_, k) => VARIANTES[(k + i) % VARIANTES.length]);
  for (const v of orden) {
    const res = await corrida(v);
    todos.push(res);
    fs.appendFileSync(SALIDA, JSON.stringify(res) + '\n');
    process.stderr.write(`${i + 1}/${CORRIDAS} ${v.nombre}: ${res.fps} FPS, p95 ${res.p95_ms}, máx ${res.max_intervalo_ms}\n`);
  }
}
const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
console.log(`perfil ${PERFIL}, CPU ×${CPU}, ${CORRIDAS} corridas por variante. Mediana (peor caso).`);
for (const v of VARIANTES) {
  const rs = todos.filter((x) => x.variante === v.nombre);
  const col = (k, peor) => `${med(rs.map((x) => x[k]))} (${peor(...rs.map((x) => x[k]))})`;
  console.log(
    `${v.nombre.padEnd(24)} FPS ${col('fps', Math.min)} | p95 ${col('p95_ms', Math.max)} ms | intervalo máx ${col('max_intervalo_ms', Math.max)} ms | LoAF máx ${col('loaf_max_ms', Math.max)} ms | tareas largas ${col('longtask_total_ms', Math.max)} ms | cumple ${rs.filter((x) => x.cumple).length}/${rs.length} | errores ${rs.reduce((s, x) => s + x.errores.length, 0)}`,
  );
  const ctl = rs.map((x) => JSON.stringify(x.control.map((c) => [c.z, c.lat, c.lng])));
  if (new Set(ctl).size > 1) console.log(`  aviso: los encuadres difieren entre corridas: ${[...new Set(ctl)].join(' | ')}`);
}
