// Medidor de fluidez, tercera versión (revisión Codex 10, vuelta 2, P5).
// - Compara compilaciones identificadas por URL; captura el mapa con un init hook sobre window.L (sirve en cualquier
//   compilación, sin ?exp=).
// - Aprueba con los valores sin redondear y guarda los valores sin redondear; redondea solo al mostrar.
// - Repite el recorrido hasta juntar 20 s de movimiento activo. Separa el movimiento del asentamiento (700 ms después
//   de cada gesto) y da las dos cosas y el total.
// - MODO=gestos (pellizcos y arrastres reales) o MODO=control (zoom y desplazamiento programados, encuadres idénticos).
// - Registra metadatos y si el navegador informa long animation frames.
// Uso: node medir3.mjs <node_modules de sitio> <salida.jsonl>
// Variables: COMPILACIONES="nombre=url;...", PERFIL=movil|escritorio, CPU, CORRIDAS (5), MODO
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { chromium } = require('@playwright/test');
const SALIDA = process.argv[3];
const PERFIL = process.env.PERFIL ?? 'movil';
const CPU = Number(process.env.CPU ?? (PERFIL === 'movil' ? 4 : 1));
const CORRIDAS = Number(process.env.CORRIDAS ?? 5);
const MODO = process.env.MODO ?? 'gestos';
const ACTIVO_MIN = 20000; // ms de movimiento activo por corrida (protocolo de etapa2-visor.md)
const VARIANTES = (process.env.COMPILACIONES ?? 'base=http://localhost:4321/').split(';').map((p) => {
  const i = p.indexOf('=');
  return { nombre: p.slice(0, i), url: p.slice(i + 1) };
});
const REVISIONES = Object.fromEntries((process.env.REVISIONES ?? '').split(';').filter(Boolean).map((p) => p.split('=')));
import crypto from 'node:crypto';
async function huella(url) {
  const html = await (await fetch(url)).text();
  const js = /\/_astro\/index[^"]*\.js/.exec(html)?.[0];
  const h = (t) => crypto.createHash('sha256').update(t).digest('hex').slice(0, 12);
  return { html: h(html), js: js ? `${js.split('/').pop()} ${h(await (await fetch(new URL(js, url))).text())}` : null };
}
const ganchoMapa = () => {
  let real;
  Object.defineProperty(window, 'L', {
    configurable: true,
    get: () => real,
    set: (v) => {
      real = v;
      v.Map.addInitHook(function () {
        window.__mapa = this;
      });
    },
  });
};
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
  await marcar('mov');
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
  if (MODO === 'control') {
    const zoom = (d) =>
      page.evaluate(
        ({ d, c }) =>
          new Promise((ok) => {
            const m = window.__mapa;
            const caja = document.querySelector('#mapa').getBoundingClientRect();
            m.once('zoomend', () => ok());
            m.setZoomAround([c.x - caja.left, c.y - caja.top], m.getZoom() + d, { animate: true });
          }),
        { d, c },
      );
    const mover = (dx, dy) =>
      page.evaluate(
        ({ dx, dy }) =>
          new Promise((ok) => {
            const m = window.__mapa;
            m.once('moveend', () => ok());
            m.panBy([dx, dy], { animate: true, duration: 0.5, easeLinearity: 0.5 });
          }),
        { dx, dy },
      );
    for (let i = 0; i < 3; i++) await gesto(page, marcar, () => zoom(0.5));
    await control('acercado');
    for (const [dx, dy] of [[-180, 0], [0, -150], [200, 120], [-0.9 * c.w, 0]]) await gesto(page, marcar, () => mover(-dx, -dy));
    await control('arrastrado');
    for (let i = 0; i < 3; i++) await gesto(page, marcar, () => zoom(-0.5));
    await control('alejado');
  } else if (PERFIL === 'movil') {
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
  await ctx.addInitScript(ganchoMapa);
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  const cdp = await ctx.newCDPSession(page);
  const url = v.url;
  await page.goto(url, { waitUntil: 'load' });
  await listo(page);
  await recorrido(page, cdp); // calentar la caché HTTP de teselas y datos
  await page.reload({ waitUntil: 'load' });
  await listo(page);
  await page.evaluate(() => {
    const c = window.__mapa.getCenter();
    window.__inicio = { c: [c.lat, c.lng], z: window.__mapa.getZoom() };
  });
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
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__loaf.push([e.startTime, e.duration, e.blockingDuration]))).observe({ type: 'long-animation-frame' });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push([e.startTime, e.duration]))).observe({ type: 'longtask' });
  });
  const marcar = (tipo) => page.evaluate((tipo) => window.__ven.push([tipo, performance.now()]), tipo);
  const loafSoportado = await page.evaluate(() => PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'));
  // Repetir el recorrido (desde la misma vista) hasta juntar 20 s de movimiento activo.
  let activo = 0;
  let vueltas = 0;
  while (activo < ACTIVO_MIN && vueltas < 8) {
    if (vueltas > 0) {
      await page.evaluate(() => window.__mapa.setView(window.__inicio.c, window.__inicio.z, { animate: false }));
      await page.waitForTimeout(600);
    }
    await recorrido(page, cdp, marcar);
    vueltas++;
    activo = await page.evaluate(() => {
      let s = 0;
      for (let i = 0; i < window.__ven.length; i += 3) s += window.__ven[i + 1][1] - window.__ven[i][1];
      return s;
    });
  }
  const r = await page.evaluate(() => {
    window.__stop = true;
    return { f: window.__f, ven: window.__ven, loaf: window.__loaf, lt: window.__lt, control: window.__control };
  });
  await browser.close();

  // Ventanas de cada gesto: [ini, mov] es el movimiento; [mov, fin] el asentamiento.
  const mov = [], asen = [];
  for (let i = 0; i < r.ven.length; i += 3) {
    mov.push([r.ven[i][1], r.ven[i + 1][1]]);
    asen.push([r.ven[i + 1][1], r.ven[i + 2][1]]);
  }
  const en = (vs) => (t) => vs.some(([a, b]) => t >= a && t <= b);
  const stats = (vs) => {
    const d = en(vs);
    const iv = [];
    for (let i = 1; i < r.f.length; i++) if (d(r.f[i])) iv.push(r.f[i] - r.f[i - 1]);
    const ord = [...iv].sort((a, b) => a - b);
    // Long animation frames dentro de una ventana, y aparte los que la cruzan (para diagnosticar, no para aprobar).
    const loaf = r.loaf.filter(([t, dur]) => d(t) && d(t + dur));
    const loafBorde = r.loaf.filter(([t, dur]) => d(t) !== d(t + dur) || vs.some(([a, b]) => t < a && t + dur > b));
    const lt = r.lt.filter(([t]) => d(t));
    return {
      ms: vs.reduce((s, [a, b]) => s + (b - a), 0),
      cuadros: iv.length,
      fps: (1000 * iv.length) / iv.reduce((a, b) => a + b, 0),
      p95: ord[Math.min(ord.length - 1, Math.floor(0.95 * ord.length))],
      max: Math.max(...iv),
      loaf_max: loaf.length ? Math.max(...loaf.map((x) => x[1])) : 0,
      loaf_mas_100: loaf.filter((x) => x[1] > 100).length,
      loaf_borde: loafBorde.map(([t, dur, bl]) => [Math.round(t), Math.round(dur), Math.round(bl ?? 0)]),
      lt_total: lt.reduce((s, x) => s + x[1], 0),
    };
  };
  const todo = stats([...mov, ...asen]);
  const res = {
    variante: v.nombre,
    url: v.url,
    perfil: PERFIL,
    modo: MODO,
    cpu: CPU,
    vueltas,
    loaf_soportado: loafSoportado,
    movimiento: stats(mov),
    asentamiento: stats(asen),
    todo,
    // Se aprueba con los valores sin redondear.
    cumple: todo.fps >= 50 && todo.p95 <= 33.4 && todo.max <= 100,
    control: r.control,
    errores,
  };
  return res;
}

const todos = [];
{
  const b = await chromium.launch();
  const comp = [];
  for (const v of VARIANTES) comp.push({ ...v, revision: REVISIONES[v.nombre] ?? null, servido: await huella(v.url) });
  fs.appendFileSync(SALIDA, JSON.stringify({ metadatos: { fecha: new Date().toString(), chromium: b.version(), perfil: PERFIL, modo: MODO, cpu: CPU, corridas: CORRIDAS, compilaciones: comp, asentar_ms: ASENTAR, activo_min_ms: ACTIVO_MIN } }) + '\n');
  for (const c of comp) console.log(`compilación ${c.nombre}: revisión ${c.revision ?? 'sin dato'}, html ${c.servido.html}, js ${c.servido.js}`);
  await b.close();
}
for (let i = 0; i < CORRIDAS; i++) {
  // Orden alternado: cada corrida empieza por una variante distinta.
  const orden = VARIANTES.map((_, k) => VARIANTES[(k + i) % VARIANTES.length]);
  for (const v of orden) {
    const res = await corrida(v);
    todos.push(res);
    fs.appendFileSync(SALIDA, JSON.stringify(res) + '\n');
    process.stderr.write(`${i + 1}/${CORRIDAS} ${v.nombre}: ${res.todo.fps.toFixed(1)} FPS, máx ${res.todo.max.toFixed(1)}\n`);
  }
}
const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
console.log(`perfil ${PERFIL}, modo ${MODO}, CPU ×${CPU}, ${CORRIDAS} corridas por compilación. Mediana (peor caso), del movimiento y el asentamiento juntos.`);
for (const v of VARIANTES) {
  const rs = todos.filter((x) => x.variante === v.nombre);
  const col = (f, peor) => `${f1(med(rs.map(f)))} (${f1(peor(...rs.map(f))) })`;
  console.log(
    `${v.nombre.padEnd(22)} activo ${f1(med(rs.map((x) => x.movimiento.ms)) / 1000)} s | FPS ${col((x) => x.todo.fps, Math.min)} | p95 ${col((x) => x.todo.p95, Math.max)} ms | intervalo máx ${col((x) => x.todo.max, Math.max)} ms (mov ${col((x) => x.movimiento.max, Math.max)}, asent ${col((x) => x.asentamiento.max, Math.max)}) | LoAF máx ${col((x) => x.todo.loaf_max, Math.max)} | cumple ${rs.filter((x) => x.cumple).length}/${rs.length} | errores ${rs.reduce((s, x) => s + x.errores.length, 0)}${rs.some((x) => !x.loaf_soportado) ? ' | LoAF no soportado' : ''}`,
  );
}
if (MODO === 'control') {
  // Cada vuelta del recorrido agrega tres puntos de control; se compara cada uno con el de la misma etiqueta y vuelta.
  const porPunto = new Map();
  for (const x of todos) x.control.forEach((c, i) => {
    const k = `${c.et}#${Math.floor(i / 3)}`;
    if (!porPunto.has(k)) porPunto.set(k, new Set());
    porPunto.get(k).add(JSON.stringify([c.z, c.lat, c.lng]));
  });
  const distintos = [...porPunto].filter(([, v]) => v.size > 1);
  console.log(distintos.length === 0 ? `encuadres: idénticos en los ${porPunto.size} puntos de control, en todas las corridas y compilaciones` : `aviso: encuadres distintos en ${distintos.map(([k]) => k).join(', ')}`);
}
