// Cobertura durante el arrastre (revisión Codex 10, vuelta 2, P2). Sin pausas antes de contar.
// En cada cuadro guarda dónde está el panel del mapa y qué íconos existen (por su posición en la capa, que no cambia
// durante un arrastre). Al final, para cada ícono que se ve con el mapa quieto, calcula cuándo su lugar entró a la
// parte visible y cuándo apareció el ícono: la diferencia es cuánto tiempo hubo un hueco donde debía estar.
// Uso: node cobertura.mjs <node_modules de sitio> ; COMPILACIONES="nombre=url;..." PERFIL=movil|escritorio CPU=4|1
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { chromium } = require('@playwright/test');
const PERFIL = process.env.PERFIL ?? 'escritorio';
const CPU = Number(process.env.CPU ?? (PERFIL === 'movil' ? 4 : 1));
const COMPILACIONES = (process.env.COMPILACIONES ?? 'base=http://localhost:4321/').split(';').map((p) => { const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)]; });
const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const GESTOS = [
  // nombre, dirección (en anchos/altos de la parte visible), pasos de 16 ms, suelta en movimiento (inercia)
  ['horizontal rápido', [1.1, 0], 20, false],
  ['horizontal lento', [1.1, 0], 60, false],
  ['vertical rápido', [0, 1.1], 20, false],
  ['diagonal rápido', [0.8, 0.8], 20, false],
  ['horizontal con inercia', [0.6, 0], 10, true],
];

const ganchoMapa = () => {
  let real;
  Object.defineProperty(window, 'L', {
    configurable: true,
    get: () => real,
    set: (v) => {
      real = v;
      v.Map.addInitHook(function () { window.__mapa = this; });
    },
  });
};

async function gesto(page, cdp, nombre, [ux, uy], pasos, inercia) {
  const zona = await page.evaluate(() => {
    const m = document.querySelector('#mapa').getBoundingClientRect();
    const hoja = document.querySelector('.album').getBoundingClientRect();
    const abajo = matchMedia('(min-width: 960px)').matches ? m.bottom : Math.min(m.bottom, hoja.top);
    return { left: m.left, top: m.top, right: m.right, bottom: abajo };
  });
  const w = zona.right - zona.left, h = zona.bottom - zona.top;
  // En el celular el dedo no sale de la pantalla: el gesto se limita a 0,9 de la parte visible.
  const lim = PERFIL === 'movil' ? 0.9 : 1.2;
  const dx = Math.min(ux, lim) * w, dy = Math.min(uy, lim) * h;
  // Siempre empieza dentro del mapa, cerca del borde opuesto a la dirección del gesto.
  const x0 = dx > 0 ? zona.left + 0.05 * w : zona.left + w / 2 + (dy > 0 ? 0.1 * w : 0);
  const y0 = dy > 0 ? zona.top + 0.12 * h : zona.top + h / 2;
  await page.evaluate(() => {
    window.__cuadros = [];
    const pane = document.querySelector('.leaflet-map-pane');
    const pos = (el) => {
      const m = /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(el.style.transform);
      return m ? [+m[1], +m[2]] : [0, 0];
    };
    const loop = (t) => {
      const iconos = [...document.querySelectorAll('.leaflet-marker-icon')].map((e) => pos(e).map(Math.round).join(','));
      window.__cuadros.push({ t, pane: pos(pane), iconos });
      if (!window.__parar) requestAnimationFrame(loop);
    };
    window.__parar = false;
    requestAnimationFrame(loop);
  });
  if (PERFIL === 'movil') {
    const toque = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    await toque('touchStart', x0, y0);
    for (let i = 1; i <= pasos; i++) { await toque('touchMove', x0 + (dx * i) / pasos, y0 + (dy * i) / pasos); await page.waitForTimeout(16); }
    if (!inercia) await page.waitForTimeout(120);
    await toque('touchEnd', 0, 0);
  } else {
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    for (let i = 1; i <= pasos; i++) { await page.mouse.move(x0 + (dx * i) / pasos, y0 + (dy * i) / pasos); await page.waitForTimeout(16); }
    if (!inercia) await page.waitForTimeout(120);
    await page.mouse.up();
  }
  await page.waitForTimeout(1500); // inercia y asentamiento
  return page.evaluate((zona) => {
    window.__parar = true;
    const cuadros = window.__cuadros;
    const mapa = document.querySelector('#mapa').getBoundingClientRect();
    const ultimo = cuadros[cuadros.length - 1];
    // Íconos que se ven al final, con su posición en la capa (esquina) y su tamaño.
    const tam = new Map();
    for (const e of document.querySelectorAll('.leaflet-marker-icon')) {
      const m = /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(e.style.transform);
      if (m) tam.set([Math.round(+m[1]), Math.round(+m[2])].join(','), [e.offsetWidth, e.offsetHeight]);
    }
    const dentro = (k, pane) => {
      const [x, y] = k.split(',').map(Number);
      const [w, h] = tam.get(k) ?? [44, 44];
      const cx = mapa.left + pane[0] + x + w / 2, cy = mapa.top + pane[1] + y + h / 2;
      return cx > zona.left && cx < zona.right && cy > zona.top && cy < zona.bottom;
    };
    const finales = ultimo.iconos.filter((k) => dentro(k, ultimo.pane));
    const t0 = cuadros[0].t;
    const latencias = [];
    let peorHueco = 0; // mayor fracción de lugares ya expuestos sin su ícono, en un mismo cuadro
    const expuesto = new Map(), aparecido = new Map();
    for (const c of cuadros) {
      const presentes = new Set(c.iconos);
      let expuestos = 0, faltan = 0;
      for (const k of finales) {
        if (dentro(k, c.pane)) {
          if (!expuesto.has(k)) expuesto.set(k, c.t);
          expuestos++;
          if (!presentes.has(k)) faltan++;
        }
        if (presentes.has(k) && !aparecido.has(k)) aparecido.set(k, c.t);
      }
      if (expuestos >= 5) peorHueco = Math.max(peorHueco, faltan / expuestos);
    }
    for (const k of finales) {
      const e = expuesto.get(k) ?? t0, a = aparecido.get(k) ?? Infinity;
      latencias.push(Math.max(0, a - e));
    }
    latencias.sort((a, b) => a - b);
    return {
      movido: Math.round(Math.hypot(ultimo.pane[0] - cuadros[0].pane[0], ultimo.pane[1] - cuadros[0].pane[1])),
      cuadros: cuadros.length,
      iconos: finales.length,
      latencia_max_ms: Math.round(latencias[latencias.length - 1] ?? 0),
      latencia_p95_ms: Math.round(latencias[Math.floor(0.95 * (latencias.length - 1))] ?? 0),
      tarde_100: latencias.filter((x) => x > 100).length,
      peor_hueco: Math.round(100 * peorHueco),
    };
  }, zona);
}

const browser = await chromium.launch();
console.log(`perfil ${PERFIL}, CPU ×${CPU}. Por gesto: latencia máxima y p95 de aparición, íconos que tardaron más de 100 ms, y el peor cuadro (porcentaje de lugares ya expuestos sin su ícono).`);
for (const [nombre, url] of COMPILACIONES) {
  const filas = [];
  for (const [g, dir, pasos, inercia] of GESTOS) {
    const ctx = await browser.newContext(PERFIL === 'movil'
      ? { viewport: { width: 412, height: 860 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: UA_ANDROID }
      : { viewport: { width: 1366, height: 768 } });
    await ctx.addInitScript(ganchoMapa);
    const page = await ctx.newPage();
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e)));
    const cdp = await ctx.newCDPSession(page);
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__mapa && document.querySelectorAll('.leaflet-marker-icon').length > 0, null, { timeout: 30000 });
    // Mismo encuadre de partida en todas: Vice City, un nivel más cerca que la vista inicial, centrado en lo visible.
    await page.evaluate(() => {
      const m = window.__mapa;
      m.setView([-238, 229], 4.5, { animate: false });
      const caja = document.querySelector('#mapa').getBoundingClientRect();
      const hoja = document.querySelector('.album').getBoundingClientRect();
      const tapa = matchMedia('(min-width: 960px)').matches ? 0 : Math.max(0, caja.bottom - hoja.top);
      m.panBy([0, tapa / 2], { animate: false });
    });
    await page.waitForTimeout(1200);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    const r = await gesto(page, cdp, g, dir, pasos, inercia);
    filas.push(`${g.padEnd(24)} movió ${String(r.movido).padStart(4)} px | máx ${String(r.latencia_max_ms).padStart(4)} ms | p95 ${String(r.latencia_p95_ms).padStart(4)} ms | tarde >100 ms ${r.tarde_100}/${r.iconos} | peor cuadro ${r.peor_hueco} % sin ícono${errores.length ? ' | errores ' + errores.length : ''}`);
    await ctx.close();
  }
  console.log(`### ${nombre}\n  ${filas.join('\n  ')}`);
}
await browser.close();
