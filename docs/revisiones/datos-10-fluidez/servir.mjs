// Sirve dist/client con brotli y caché larga en /_astro, como Vercel. Uso: node servir.mjs <carpeta> <puerto>
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const raiz = path.resolve(process.argv[2]);
const puerto = Number(process.argv[3] ?? 4321);
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.png': 'image/png', '.webp': 'image/webp', '.map': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain' };
const cache = new Map();
http.createServer((req, res) => {
  let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (ruta.endsWith('/')) ruta += 'index.html';
  const archivo = path.join(raiz, ruta);
  if (!archivo.startsWith(raiz) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
    res.writeHead(404); res.end(); return;
  }
  const ext = path.extname(archivo);
  const cabeceras = { 'content-type': tipos[ext] ?? 'application/octet-stream' };
  cabeceras['cache-control'] = ruta.startsWith('/_astro/') ? 'public, max-age=31536000, immutable' : 'no-cache';
  let cuerpo = fs.readFileSync(archivo);
  if (/\.(html|js|css|json|svg|map|xml|txt)$/.test(ext) && /\bbr\b/.test(req.headers['accept-encoding'] ?? '')) {
    const clave = archivo + fs.statSync(archivo).mtimeMs;
    if (!cache.has(clave)) cache.set(clave, zlib.brotliCompressSync(cuerpo, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }));
    cuerpo = cache.get(clave);
    cabeceras['content-encoding'] = 'br';
  }
  res.writeHead(200, cabeceras);
  res.end(cuerpo);
}).listen(puerto, () => console.log(`listo en http://localhost:${puerto}`));
