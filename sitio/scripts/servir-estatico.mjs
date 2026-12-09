// Sirve la compilación estática (.vercel/output/static) con los encabezados de caché que Vercel pone en /_astro/.
// Solo para las pruebas de extremo a extremo: uso `node scripts/servir-estatico.mjs <carpeta> <puerto>`.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, posix } from 'node:path';

const [raiz = '.vercel/output/static', puerto = '4321'] = process.argv.slice(2);
const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

createServer(async (req, res) => {
  let ruta = posix.normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname));
  if (ruta.includes('..')) return res.writeHead(400).end();
  if (ruta.endsWith('/')) ruta += 'index.html';
  if (!extname(ruta)) ruta += '/index.html';
  try {
    const cuerpo = await readFile(join(raiz, ruta));
    res.writeHead(200, {
      'Content-Type': tipos[extname(ruta)] ?? 'application/octet-stream',
      'Cache-Control': ruta.startsWith('/_astro/')
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=0, must-revalidate',
    });
    res.end(cuerpo);
  } catch {
    res.writeHead(404).end();
  }
}).listen(Number(puerto));
