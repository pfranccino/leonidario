// Tile benchmark: first view and an eight-step tour (zoom and pan) with an empty cache. Measures tile bytes and requests, time until
// the visible map is sharp, wait after each step and the peak of decoded tile memory (width x height x 4 of the images in the DOM).
// Usage: node measure-tiles.mjs <repo/site> <out.jsonl>; VARIANTS="name=url;...", PROFILE=phone|desktop, NET=slow4g|4g|wifi, RUNS, PAGES
import { createRequire } from 'node:module'; import path from 'node:path'; import fs from 'node:fs';
const { chromium } = createRequire(path.join(process.argv[2], 'x.js'))('@playwright/test');
const out = process.argv[3], PROFILE = process.env.PROFILE ?? 'phone', NET = process.env.NET ?? '4g', RUNS = +(process.env.RUNS ?? 3);
const nets = { slow4g: [1.6e6, 150], '4g': [9e6, 60], wifi: [40e6, 20] };
const variants = process.env.VARIANTS.split(';').map((p) => { const i = p.indexOf('='); return [p.slice(0, i), p.slice(i + 1)]; });
const ctxOpts = PROFILE === 'phone'
  ? { viewport: { width: 412, height: 839 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' }
  : { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 };
const hook = () => { let real; Object.defineProperty(window, 'L', { configurable: true, get: () => real, set: (v) => { real = v; v.Map.addInitHook(function () { window.__m = this; }); } });
  window.__lcp = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__lcp = e.startTime; window.__lcpEl = e.element?.className; })).observe({ type: 'largest-contentful-paint', buffered: true });
  window.__peak = 0; window.__peakN = 0;
  // The first view is sharp when every tile image touching the uncovered map is loaded.
  window.__pending = () => { const b = document.querySelector('#mapa').getBoundingClientRect(); const s = document.querySelector('.album')?.getBoundingClientRect(); const bottom = innerWidth >= 960 ? b.bottom : Math.min(b.bottom, s?.top ?? b.bottom);
    let n = 0, tot = 0; for (const i of document.querySelectorAll('.leaflet-tile-pane img')) { const r = i.getBoundingClientRect(); if (r.right <= b.left || r.left >= b.right || r.bottom <= b.top || r.top >= bottom) continue; tot++; if (!i.complete || !i.naturalWidth) n++; } return tot ? n : 99; };
  const sample = () => { let mb = 0, n = 0; for (const i of document.querySelectorAll('.leaflet-tile-pane img')) if (i.complete) { mb += i.naturalWidth * i.naturalHeight * 4; n++; } mb /= 2 ** 20; if (mb > window.__peak) { window.__peak = mb; window.__peakN = n; } };
  const loop = () => { sample(); if (!window.__first && window.__m && window.__m._loaded && window.__pending() === 0) window.__first = performance.now(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); };
async function run(name, base, page0) {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...ctxOpts, ignoreHTTPSErrors: true, bypassCSP: true, serviceWorkers: 'block' });
  await ctx.addInitScript(hook); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.route('**/_vercel/**', (r) => r.fulfill({ status: 204, body: '' }));
  const c = await ctx.newCDPSession(p); await c.send('Network.enable'); let bytes = 0, reqs = 0; const tileIds = new Set();
  c.on('Network.requestWillBeSent', (e) => { if (/\/v\d+\/.*webp/.test(e.request.url)) tileIds.add(e.requestId); });
  c.on('Network.loadingFinished', (e) => { if (tileIds.has(e.requestId)) { bytes += e.encodedDataLength; reqs++; } });
  const [bps, rtt] = nets[NET]; await c.send('Network.emulateNetworkConditions', { offline: false, latency: rtt, downloadThroughput: bps / 8, uploadThroughput: bps / 16 });
  await c.send('Emulation.setCPUThrottlingRate', { rate: PROFILE === 'phone' ? 4 : 1 });
  await p.goto(base + page0, { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__first && document.querySelectorAll('.leaflet-marker-icon').length > 0, null, { timeout: 60000 });
  const first = await p.evaluate(() => ({ first: window.__first, lcp: window.__lcp, el: window.__lcpEl })); const firstBytes = bytes, firstReqs = reqs;
  await p.waitForTimeout(2500); // reading time; prefetch may run
  const waits = [];
  const W = ctxOpts.viewport.width;
  const steps = [['z', 1], ['p', -0.6 * W, 0], ['z', 1], ['p', 0, -300], ['z', 1], ['p', 0.6 * W, 200], ['p', 0.6 * W, 0], ['z', -2]];
  for (const s of steps) {
    const w = await p.evaluate(async (s) => { const m = window.__m; await new Promise((ok) => { const ev = s[0] === 'z' ? 'zoomend' : 'moveend'; m.once(ev, ok); if (s[0] === 'z') m.setZoom(m.getZoom() + s[1]); else m.panBy([-s[1], -s[2]], { animate: true, duration: 0.4 }); });
      const t = performance.now(); await new Promise((ok) => { const f = () => (window.__pending() === 0 || performance.now() - t > 20000 ? ok() : requestAnimationFrame(f)); requestAnimationFrame(f); }); return performance.now() - t; }, s);
    waits.push(Math.round(w)); await p.waitForTimeout(700);
  }
  const mem = await p.evaluate(() => [window.__peak, window.__peakN]); await b.close();
  return { name, page: page0, PROFILE, NET, first: Math.round(first.first), lcp: Math.round(first.lcp), el: first.el, firstKB: Math.round(firstBytes / 1024), firstReqs, totalKB: Math.round(bytes / 1024), reqs, waits, waitSum: waits.reduce((a, x) => a + x, 0), peakMB: Math.round(mem[0]), peakN: mem[1], errs };
}
const med = (x) => [...x].sort((a, b) => a - b)[x.length >> 1]; const all = [];
for (const pg of (process.env.PAGES ?? '/vice-city').split(',')) for (let i = 0; i < RUNS; i++) { const rs = await Promise.all(variants.map(([n, u]) => run(n, u, pg))); all.push(...rs); rs.forEach((r) => fs.appendFileSync(out, JSON.stringify(r) + '\n')); }
for (const pg of new Set(all.map((r) => r.page))) for (const [n] of variants) { const r = all.filter((x) => x.name === n && x.page === pg); console.log(PROFILE, NET, pg.padEnd(11), n.padEnd(8), 'sharp', med(r.map((x) => x.first)), 'lcp', med(r.map((x) => x.lcp)), '| first view', med(r.map((x) => x.firstKB)), 'KB', r[0].firstReqs, 'req | tour', med(r.map((x) => x.totalKB)), 'KB', r[0].reqs, 'req | wait', med(r.map((x) => x.waitSum)), 'ms', JSON.stringify(r[0].waits), '| peak', med(r.map((x) => x.peakMB)), 'MB', r[0].peakN, 'img', r.flatMap((x) => x.errs).slice(0, 2).join()); }
