import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(path.join(process.argv[2], 'x.js'));
const { webkit } = require('@playwright/test');
const b = await webkit.launch();
for (const url of process.argv.slice(3)) {
  const p = await b.newPage();
  const msgs = [];
  p.on('pageerror', (e) => msgs.push('pageerror: ' + e.message));
  p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && msgs.push(m.type() + ': ' + m.text()));
  p.on('requestfailed', (r) => msgs.push('falló: ' + r.url() + ' ' + r.failure()?.errorText));
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(4000);
  const n = await p.locator('#faltan-lista .casillero').count();
  console.log(`${url}: casilleros ${n}`);
  for (const m of msgs.slice(0, 8)) console.log('  ' + m.slice(0, 220));
  await p.close();
}
await b.close();
