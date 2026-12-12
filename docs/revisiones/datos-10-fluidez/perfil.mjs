// Perfil de CPU (JS) y traza de render durante el recorrido, para saber dónde se va el tiempo.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { chromium } = require('@playwright/test');

async function recorrido(page) {
  const { width, height } = page.viewportSize();
  const cx = width / 2, cy = height * 0.35;
  await page.mouse.move(cx, cy);
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(700); }
  for (const [dx, dy] of [[-250, 0], [0, -200], [250, 120], [0, 150]]) {
    await page.mouse.move(cx, cy); await page.mouse.down();
    await page.mouse.move(cx + dx, cy + dy, { steps: 20 }); await page.mouse.up();
    await page.waitForTimeout(500);
  }
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(700); }
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await page.goto(process.env.URL_MAPA ?? 'https://leonidario.app/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await recorrido(page);
await page.waitForTimeout(1000);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

// Traza de Chrome: tiempos por categoría (script, estilo, layout, pintura, decodificación de imágenes...).
const eventos = [];
cdp.on('Tracing.dataCollected', (d) => eventos.push(...d.value));
const fin = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
await cdp.send('Tracing.start', {
  categories: 'devtools.timeline,disabled-by-default-devtools.timeline,blink,cc,gpu,v8',
  transferMode: 'ReportEvents',
});
await cdp.send('Profiler.start');
await recorrido(page);
const { profile } = await cdp.send('Profiler.stop');
await cdp.send('Tracing.end');
await fin;
await browser.close();
fs.writeFileSync('perfil.cpuprofile', JSON.stringify(profile));

// Tiempo propio por función (JS).
const porId = new Map(profile.nodes.map((n) => [n.id, n]));
const dt = profile.timeDeltas;
const propio = new Map();
profile.samples.forEach((id, i) => {
  const n = porId.get(id);
  const f = n.callFrame;
  const clave = `${f.functionName || '(anónima)'}  ${f.url.split('/').pop()}:${f.lineNumber}`;
  propio.set(clave, (propio.get(clave) ?? 0) + (dt[i] ?? 0) / 1000);
});
console.log('--- JS: tiempo propio (ms) ---');
[...propio].sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, v]) => console.log(v.toFixed(0).padStart(6), k));

// Hilo principal: suma por tipo de evento (sin anidar los hijos de RunTask).
const pid = eventos.find((e) => e.name === 'TracingStartedInBrowser')?.args?.data?.frames?.[0]?.processId;
const total = new Map();
for (const e of eventos) {
  if (e.ph !== 'X' || !e.dur) continue;
  if (pid && e.pid !== pid) continue;
  if (!/^(FunctionCall|EvaluateScript|TimerFire|FireAnimationFrame|EventDispatch|UpdateLayoutTree|Layout|Paint|PrePaint|Layerize|UpdateLayer|CompositeLayers|Commit|ParseHTML|ImageDecodeTask|Decode Image|Decode LazyPixelRef|RasterTask|MajorGC|MinorGC|V8.GC_SCAVENGER|HitTest|RunTask)$/.test(e.name)) continue;
  total.set(e.name, (total.get(e.name) ?? 0) + e.dur / 1000);
}
console.log('--- Traza: ms por evento (proceso de la página) ---');
[...total].sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(v.toFixed(0).padStart(6), k));
