// HTTP/2 server for the tile benchmark: the static build with Brotli and the local tiles, with the tiles origin rewritten to itself.
// Usage: node serve-build-and-tiles.mjs <port> <static folder> "v4=<folder>;v5=<folder>". It needs key.pem and cert.pem next to it:
//   openssl req -x509 -newkey rsa:2048 -nodes -keyout key.pem -out cert.pem -days 30 -subj "/CN=localhost"
import http2 from 'node:http2'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
const [port, dir, tilesArg] = process.argv.slice(2); const here = import.meta.dirname;
const tiles = Object.fromEntries(tilesArg.split(';').map((p) => p.split('=')));
const T = { '.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.webmanifest':'application/manifest+json' };
const cache = new Map();
http2.createSecureServer({ key: fs.readFileSync(path.join(here,'key.pem')), cert: fs.readFileSync(path.join(here,'cert.pem')), allowHTTP1: true }, (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'https://x').pathname);
  const m = /^\/(v\d+)\/(.+\.webp)$/.exec(p);
  let f = m ? path.join(tiles[m[1]] ?? 'none', m[2]) : path.join(dir, p);
  if (!m && !path.extname(f)) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  const type = T[path.extname(f)] ?? 'application/octet-stream'; let body = cache.get(f), h = { 'content-type': type };
  const text = /text|json|svg/.test(type) || type.includes('javascript');
  if (!body) { body = fs.readFileSync(f);
    if (text) body = zlib.brotliCompressSync(Buffer.from(body.toString('utf8').replaceAll('https://leonidario-teselas.paul-ayala023.workers.dev', `https://localhost:${port}`)), { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } });
    cache.set(f, body); }
  if (text) h['content-encoding'] = 'br';
  if (m || p.startsWith('/_astro/')) h['cache-control'] = 'public, max-age=31536000, immutable';
  if (m) h['access-control-allow-origin'] = '*';
  h['timing-allow-origin'] = '*';
  res.writeHead(200, h); res.end(body);
}).listen(+port, () => console.log('ready', port));
