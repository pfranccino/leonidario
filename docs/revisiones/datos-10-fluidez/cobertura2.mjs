// Cobertura durante el arrastre, segunda versión (revisión Codex 10, vuelta 3, P2).
// - Solo pines (.pin) y pilas (.pila-pin), no rótulos. Identidad: nombre accesible (o cifra de la pila) y posición en
//   la capa redondeada a 4 px. El centro es la traslación del ícono (Leaflet ya ancla con márgenes negativos).
// - Referencia independiente: antes del gesto se recorre el mismo camino con panBy programado, esperando a que el mapa
//   se asiente en cada paso, y se junta todo lo que debería verse. panBy no reinicia el origen de la capa.
// - En cada cuadro del gesto real: qué elementos de la referencia caen en la parte visible y cuáles existen. Para cada
//   elemento se suman sus intervalos de ausencia mientras debía verse (desapariciones y reapariciones incluidas).
// Uso: node cobertura2.mjs <node_modules de sitio> ; COMPILACIONES="nombre=url;..." PERFIL=movil|escritorio CPU
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { chromium } = require('@playwright/test');
const SALIDA = process.argv[3];
const PERFIL = process.env.PERFIL ?? 'escritorio';
const CPU = Number(process.env.CPU ?? (PERFIL === 'movil' ? 4 : 1));
const COMPILACIONES = (process.env.COMPILACIONES ?? 'base=http://localhost:4321/').split(';').map((p) => {
  const i = p.indexOf('=');
  return [p.slice(0, i), p.slice(i + 1)];
});
const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
// nombre, dirección (fracción de la parte visible), pasos de 16 ms, suelta en movimiento
const GESTOS = [
  ['horizontal rápido', [1, 0], 20, false],
  ['horizontal lento', [1, 0], 60, false],
  ['vertical rápido', [0, 1], 20, false],
  ['diagonal rápido', [0.8, 0.8], 20, false],
  ['con inercia', [0.6, 0], 10, true],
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
  // Elementos de la capa de marcadores con su identidad y su posición en la capa.
  window.__elementos = () => {
    const out = [];
    for (const e of document.querySelectorAll('.leaflet-marker-icon.pin, .leaflet-marker-icon.pila-pin')) {
      const m = /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(e.style.transform);
      if (!m) continue;
      const x = +m[1], y = +m[2];
      const nombre = e.classList.contains('pila-pin') ? 'pila ' + (e.textContent ?? '').trim().split(/\s/)[0] : e.getAttribute('aria-label') ?? '';
      out.push([`${nombre}@${Math.round(x / 4)},${Math.round(y / 4)}`, x, y]);
    }
    return out;
  };
  window.__zona = () => {
    const m = document.querySelector('#mapa').getBoundingClientRect();
    const hoja = document.querySelector('.album').getBoundingClientRect();
    const abajo = matchMedia('(min-width: 960px)').matches ? m.bottom : Math.min(m.bottom, hoja.top);
    return { left: m.left, top: m.top, right: m.right, bottom: abajo, mapaLeft: m.left, mapaTop: m.top };
  };
  window.__pane = () => {
    const m = /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(document.querySelector('.leaflet-map-pane').style.transform);
    return m ? [+m[1], +m[2]] : [0, 0];
  };
};

async function medirGesto(page, cdp, [ux, uy], pasos, inercia, sentido) {
  const zona = await page.evaluate(() => window.__zona());
  const w = zona.right - zona.left, h = zona.bottom - zona.top;
  const lim = PERFIL === 'movil' ? 0.85 : 1.1;
  const dx = sentido * Math.min(Math.abs(ux), lim) * w * Math.sign(ux || 1) * (ux === 0 ? 0 : 1);
  const dy = sentido * Math.min(Math.abs(uy), lim) * h * (uy === 0 ? 0 : 1);
  // El gesto empieza dentro del mapa, del lado opuesto a hacia donde va.
  const x0 = dx > 0 ? zona.left + 0.07 * w : dx < 0 ? zona.right - 0.07 * w : zona.left + w / 2;
  const y0 = dy > 0 ? zona.top + 0.12 * h : dy < 0 ? zona.bottom - 0.07 * h : zona.top + h / 2;

  // 1. Referencia: recorrer el mismo camino con panBy (el contenido se mueve como el dedo: panBy opuesto), asentando.
  const extra = inercia ? 1.6 : 1; // la inercia sigue de largo: se recorre un poco más
  const ref = await page.evaluate(
    async ({ dx, dy, extra }) => {
      const m = window.__mapa;
      const vistos = new Map();
      const pasos = 12;
      const juntar = () => { for (const [k, x, y] of window.__elementos()) vistos.set(k, [x, y]); };
      juntar();
      for (let i = 1; i <= pasos; i++) {
        m.panBy([(-dx * extra) / pasos, (-dy * extra) / pasos], { animate: false });
        await new Promise((r) => setTimeout(r, 250));
        juntar();
      }
      m.panBy([dx * extra, dy * extra], { animate: false });
      await new Promise((r) => setTimeout(r, 600));
      return [...vistos.entries()];
    },
    { dx, dy, extra },
  );

  // 2. Gesto real con muestreo por cuadro.
  await page.evaluate(() => {
    window.__cuadros = [];
    window.__parar = false;
    const loop = (t) => {
      window.__cuadros.push({ t, pane: window.__pane(), presentes: window.__elementos().map((e) => e[0]) });
      if (!window.__parar) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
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
  await page.waitForTimeout(1500);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const cuadros = await page.evaluate(() => { window.__parar = true; return window.__cuadros; });

  // 3. Ausencias de cada elemento de la referencia mientras debía verse.
  const dentro = (x, y, pane) => {
    const cx = zona.mapaLeft + pane[0] + x, cy = zona.mapaTop + pane[1] + y;
    return cx > zona.left + 2 && cx < zona.right - 2 && cy > zona.top + 2 && cy < zona.bottom - 2;
  };
  const ausencia = new Map(); // id → [máximo intervalo, total]
  const actual = new Map(); // id → inicio de la ausencia en curso
  let peor = 0;
  for (let f = 0; f < cuadros.length; f++) {
    const c = cuadros[f];
    const pres = new Set(c.presentes);
    let deben = 0, faltan = 0;
    for (const [id, [x, y]] of ref) {
      const debe = dentro(x, y, c.pane);
      const falta = debe && !pres.has(id);
      if (debe) deben++;
      if (falta) {
        faltan++;
        if (!actual.has(id)) actual.set(id, c.t);
      } else if (actual.has(id)) {
        const d = c.t - actual.get(id);
        const [mx, tot] = ausencia.get(id) ?? [0, 0];
        ausencia.set(id, [Math.max(mx, d), tot + d]);
        actual.delete(id);
      }
    }
    if (deben >= 5) peor = Math.max(peor, faltan / deben);
  }
  const fin = cuadros[cuadros.length - 1].t;
  for (const [id, t0] of actual) {
    const [mx, tot] = ausencia.get(id) ?? [0, 0];
    ausencia.set(id, [Math.max(mx, fin - t0), tot + fin - t0]);
  }
  const maximos = [...ausencia.values()].map((a) => a[0]).sort((a, b) => a - b);
  const movido = Math.round(Math.hypot(cuadros.at(-1).pane[0] - cuadros[0].pane[0], cuadros.at(-1).pane[1] - cuadros[0].pane[1]));
  // Volver al encuadre de partida para el siguiente gesto.
  await page.evaluate(([px, py]) => { window.__mapa.panBy([px, py], { animate: false }); }, [cuadros.at(-1).pane[0] - cuadros[0].pane[0], cuadros.at(-1).pane[1] - cuadros[0].pane[1]]);
  await page.waitForTimeout(800);
  return {
    movido,
    referencia: ref.length,
    con_ausencia: maximos.length,
    ausencia_max_ms: Math.round(maximos.at(-1) ?? 0),
    ausencia_p95_ms: Math.round(maximos[Math.floor(0.95 * (maximos.length - 1))] ?? 0),
    mas_de_100ms: maximos.filter((x) => x > 100).length,
    peor_cuadro_pct: Math.round(100 * peor),
  };
}

const browser = await chromium.launch();
const filas = [];
console.log(`perfil ${PERFIL}, CPU ×${CPU}. Por gesto y sentido: ausencia más larga de un elemento que debía verse, cuántos elementos faltaron más de 100 ms y el peor cuadro.`);
for (const [nombre, url] of COMPILACIONES) {
  console.log(`### ${nombre}`);
  for (const [g, dir, pasos, inercia] of GESTOS)
    for (const sentido of [1, -1]) {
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
      await page.evaluate(() => {
        const m = window.__mapa;
        m.setView([-238, 229], 4.5, { animate: false });
        const caja = document.querySelector('#mapa').getBoundingClientRect();
        const hoja = document.querySelector('.album').getBoundingClientRect();
        const tapa = matchMedia('(min-width: 960px)').matches ? 0 : Math.max(0, caja.bottom - hoja.top);
        m.panBy([0, tapa / 2], { animate: false });
      });
      await page.waitForTimeout(1200);
      // Comprobación del cálculo del centro contra getBoundingClientRect, en los elementos que existen ahora.
      const errorCentro = await page.evaluate(() => {
        const z = window.__zona(), pane = window.__pane();
        let peor = 0;
        for (const e of document.querySelectorAll('.leaflet-marker-icon.pin, .leaflet-marker-icon.pila-pin')) {
          const m = /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(e.style.transform);
          if (!m) continue;
          const r = e.getBoundingClientRect();
          peor = Math.max(peor, Math.hypot(z.mapaLeft + pane[0] + +m[1] - (r.left + r.width / 2), z.mapaTop + pane[1] + +m[2] - (r.top + r.height / 2)));
        }
        return Math.round(peor * 10) / 10;
      });
      if (errorCentro > 2) console.log(`  aviso: el centro calculado difiere ${errorCentro} px del medido`);
      const r = await medirGesto(page, cdp, dir, pasos, inercia, sentido);
      const fila = { compilacion: nombre, url, perfil: PERFIL, cpu: CPU, gesto: g, sentido, ...r, errores: errores.length };
      filas.push(fila);
      if (SALIDA) fs.appendFileSync(SALIDA, JSON.stringify(fila) + '\n');
      console.log(`  ${(g + (sentido > 0 ? ' →' : ' ←')).padEnd(22)} movió ${String(r.movido).padStart(4)} px | ref ${String(r.referencia).padStart(3)} | ausencia máx ${String(r.ausencia_max_ms).padStart(4)} ms | >100 ms ${r.mas_de_100ms} | peor cuadro ${r.peor_cuadro_pct} %${errores.length ? ' | errores ' + errores.length : ''}`);
      await ctx.close();
    }
}
await browser.close();
