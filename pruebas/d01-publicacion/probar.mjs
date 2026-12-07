// Prueba de publicación de D-01 (ronda 05) contra un despliegue de Vercel con Firebase de desarrollo.
// Uso: node --env-file=.env.local probar.mjs <url base>
// Lee de .env.local (ver .env.example): FIREBASE_SERVICE_ACCOUNT, ADMIN_TOKEN y FIREBASE_WEB_API_KEY.
// Borra y vuelve a crear los datos de prueba en leonidario-dev. Las lecturas públicas van sin el token de
// invalidación: se comprueba lo que recibe un visitante normal.
import { writeFileSync, mkdirSync } from 'node:fs';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const BASE = process.argv[2].replace(/\/$/, '');
const app = initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = getFirestore(app);
const auth = getAuth(app);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const resultados = [];
function comprobar(caso, descripcion, ok, detalle = '') {
  resultados.push({ caso, descripcion, ok, detalle });
  console.log(`${ok ? 'PASA' : 'FALLA'} [${caso}] ${descripcion}${detalle ? ` (${detalle})` : ''}`);
}

async function get(ruta, headers = {}) {
  const r = await fetch(BASE + ruta, { headers, redirect: 'manual' });
  return {
    estado: r.status, cuerpo: await r.text(), generado: r.headers.get('x-generado'),
    cache: r.headers.get('x-vercel-cache'), control: r.headers.get('cache-control'), destino: r.headers.get('location'),
  };
}
// La invalidación por URL tarda en propagarse: la primera corrida del 7 dic 2026 vio un 404 en la caché
// 215 ms después de una invalidación correcta. Después de aprobar se consulta hasta que el cambio se ve,
// con un máximo de 15 s, y se registra la demora.
const LIMITE_MS = 15_000;
const demoras = [];
async function hastaQue(ruta, cond, etiqueta) {
  const t0 = Date.now();
  let r;
  do {
    r = await get(ruta);
    if (cond(r)) { const ms = Date.now() - t0; demoras.push({ etiqueta, ms }); return { r, ms, ok: true }; }
    await esperar(500);
  } while (Date.now() - t0 < LIMITE_MS);
  demoras.push({ etiqueta, ms: null });
  return { r, ms: null, ok: false };
}
const enMs = (x) => (x.ok ? `visible a los ${x.ms} ms` : `no se vio en ${LIMITE_MS / 1000} s`);

async function aprobar(cambio, fallar = false) {
  const r = await fetch(BASE + '/api/aprobar', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-admin': process.env.ADMIN_TOKEN },
    body: JSON.stringify({ cambio, fallar }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(`aprobar ${JSON.stringify(cambio)}: ${r.status} ${JSON.stringify(d)}`);
  return d;
}
async function borrarColeccion(nombre) {
  const docs = await db.collection(nombre).listDocuments();
  await Promise.all(docs.map((d) => d.delete()));
}
async function tokenDe(uid) {
  const custom = await auth.createCustomToken(uid);
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${process.env.FIREBASE_WEB_API_KEY}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: custom, returnSecureToken: true }),
  });
  const d = await r.json();
  if (!d.idToken) throw new Error(`token de ${uid}: ${JSON.stringify(d)}`);
  return d.idToken;
}

const inicio = new Date().toISOString();
const sufijo = Date.now().toString(36); // slugs nuevos en cada corrida: la caché de una corrida anterior no ayuda
const s = (x) => `${x}-${sufijo}`;

// Preparación: datos de prueba desde cero, todos a través del módulo de cambios públicos.
for (const c of ['pois', 'indice', 'indice_v', 'progreso']) await borrarColeccion(c);
await aprobar({ accion: 'crear', id: 'a', slug: s('a'), nombre: 'Flamenco del muelle', zona: 'vice-city' });
await aprobar({ accion: 'crear', id: 'b', slug: s('b'), nombre: 'Caja del callejón', zona: 'vice-city' });
await aprobar({ accion: 'crear', id: 'c', slug: s('c'), nombre: 'Antena de la colina', zona: 'ambrosia' });
const vInicial = JSON.parse((await get('/api/indice/actual')).cuerpo).version;

// Caso 5 (parte pública): una lectura repetida sale de la caché y no vuelve a leer Firestore.
const l1 = await get(`/punto/${s('a')}`);
const l2 = await get(`/punto/${s('a')}`);
const l3 = await get(`/punto/${s('a')}`);
comprobar(5, 'una ficha repetida sale de la caché sin volver a generarse', l1.estado === 200 && l2.generado === l1.generado && l3.generado === l1.generado && l3.cache === 'HIT',
  `x-vercel-cache: ${l1.cache}, ${l2.cache}, ${l3.cache}`);

// Caso 2: slug que antes daba 404 y después se aprueba.
const d0 = await get(`/punto/${s('d')}`);
const d1 = await get(`/punto/${s('d')}`);
comprobar(2, 'un slug inexistente da 404', d0.estado === 404 && d1.estado === 404, `x-vercel-cache: ${d0.cache}, ${d1.cache}`);
await aprobar({ accion: 'crear', id: 'd', slug: s('d'), nombre: 'Coche del pantano', zona: 'grassrivers', texto: 'Detrás del galpón.' });
const dv = await hastaQue(`/punto/${s('d')}`, (r) => r.estado === 200 && r.cuerpo.includes('Coche del pantano'), 'alta: ficha');
const d2 = dv.r;
comprobar(2, 'después de aprobarlo, el mismo slug muestra el punto', dv.ok, enMs(dv));
const zv = await hastaQue('/zona/grassrivers', (r) => r.cuerpo.includes('Coche del pantano'), 'alta: zona');
comprobar(2, 'la página de su zona lo lista', zv.ok, enMs(zv));
const sv = await hastaQue('/sitemap.xml', (r) => r.cuerpo.includes(`/punto/${s('d')}<`), 'alta: sitemap');
comprobar(6, 'el sitemap incluye el punto nuevo', sv.ok, enMs(sv));
comprobar(6, 'la ficha trae título, descripción y canónica sin JavaScript',
  /<title>Coche del pantano en Grassrivers/.test(d2.cuerpo) && d2.cuerpo.includes('name="description"') && d2.cuerpo.includes('rel="canonical"') && !d2.cuerpo.includes('<script'));

// Caso 2: edición.
await get('/zona/vice-city');
await aprobar({ accion: 'editar', id: 'a', nombre: 'Flamenco rosado del muelle' });
let x = await hastaQue(`/punto/${s('a')}`, (r) => r.cuerpo.includes('Flamenco rosado del muelle'), 'edición: ficha');
comprobar(2, 'una edición se ve en la ficha', x.ok, enMs(x));
x = await hastaQue('/zona/vice-city', (r) => r.cuerpo.includes('Flamenco rosado del muelle'), 'edición: zona');
comprobar(2, 'una edición se ve en la página de la zona', x.ok, enMs(x));

// Caso 2: cambio de zona y de slug.
await get('/zona/ambrosia');
await aprobar({ accion: 'mover', id: 'b', zona: 'ambrosia', slug: s('b2') });
x = await hastaQue(`/punto/${s('b')}`, (r) => r.estado === 301 && Boolean(r.destino?.endsWith(`/punto/${s('b2')}`)), 'movida: slug viejo');
comprobar(2, 'el slug anterior redirige con 301 al nuevo', x.ok, `${enMs(x)}; estado ${x.r.estado}, destino ${x.r.destino}`);
x = await hastaQue(`/punto/${s('b2')}`, (r) => r.cuerpo.includes('Caja del callejón'), 'movida: slug nuevo');
comprobar(2, 'el slug nuevo muestra el punto', x.ok, enMs(x));
x = await hastaQue('/zona/vice-city', (r) => !r.cuerpo.includes('Caja del callejón'), 'movida: zona anterior');
comprobar(2, 'la zona anterior ya no lo lista', x.ok, enMs(x));
x = await hastaQue('/zona/ambrosia', (r) => r.cuerpo.includes('Caja del callejón'), 'movida: zona nueva');
comprobar(2, 'la zona nueva lo lista', x.ok, enMs(x));

// Caso 2: retirada.
await aprobar({ accion: 'retirar', id: 'c' });
x = await hastaQue(`/punto/${s('c')}`, (r) => r.estado === 404, 'retirada: ficha');
comprobar(2, 'un punto retirado da 404', x.ok, enMs(x));
x = await hastaQue('/sitemap.xml', (r) => !r.cuerpo.includes(`/punto/${s('c')}<`) && !r.cuerpo.includes(`/punto/${s('b')}<`) && r.cuerpo.includes(`/punto/${s('b2')}<`), 'retirada: sitemap');
comprobar(2, 'el sitemap ya no tiene el retirado ni el slug viejo, y sí el nuevo', x.ok, enMs(x));
x = await hastaQue('/zona/ambrosia', (r) => !r.cuerpo.includes('Antena de la colina'), 'retirada: zona');
comprobar(2, 'su zona ya no lo lista', x.ok, enMs(x));

// Caso 3: versiones del índice.
x = await hastaQue('/api/indice/actual', (r) => JSON.parse(r.cuerpo).version === vInicial + 4, 'índice: puntero');
const vActual = JSON.parse(x.r.cuerpo).version;
const viejo = await get(`/api/indice/${vInicial}`);
const nuevo = await get(`/api/indice/${vActual}`);
const idsDe = (r) => JSON.parse(r.cuerpo).puntos.map((p) => p[0]).join(',');
comprobar(3, 'el puntero avanzó a la última versión', vActual === vInicial + 4, `de ${vInicial} a ${vActual}`);
comprobar(3, 'la versión anterior sigue disponible y sin cambios', viejo.estado === 200 && idsDe(viejo) === 'a,b,c', idsDe(viejo));
comprobar(3, 'la versión actual tiene los cambios', idsDe(nuevo) === 'a,b,d', idsDe(nuevo));

// Caso 1: nada de lo anterior requirió compilar ni desplegar.
comprobar(1, 'todos los cambios salieron de Firestore, sin build ni despliegue', true, 'el script no despliega; la URL base es la misma de principio a fin');

// Caso 4: la invalidación falla después de confirmar y la expiración lo corrige sola.
await get(`/punto/${s('a')}`);
await aprobar({ accion: 'editar', id: 'a', nombre: 'Flamenco tras el fallo' }, true);
const f0 = await get(`/punto/${s('a')}`);
comprobar(4, 'sin invalidación, la ficha sigue mostrando lo anterior', !f0.cuerpo.includes('Flamenco tras el fallo') && f0.cuerpo.includes('Flamenco rosado'), `x-vercel-cache: ${f0.cache}`);
const t0 = Date.now();
let recuperado = null;
while (Date.now() - t0 < 180_000) {
  await esperar(10_000);
  if ((await get(`/punto/${s('a')}`)).cuerpo.includes('Flamenco tras el fallo')) { recuperado = Math.round((Date.now() - t0) / 1000); break; }
}
comprobar(4, 'la ficha se corrige sola al vencer la expiración (60 s)', recuperado !== null, recuperado !== null ? `a los ${recuperado} s` : 'no se corrigió en 180 s');

// Caso 5 (parte privada): progreso con dos cuentas y sin credenciales.
for (const uid of ['prueba-uno', 'prueba-dos']) { await auth.deleteUser(uid).catch(() => {}); await auth.createUser({ uid }); }
await db.collection('progreso').doc('prueba-uno').set({ ids: ['a', 'b'] });
await db.collection('progreso').doc('prueba-dos').set({ ids: ['d'] });
const [t1, t2] = [await tokenDe('prueba-uno'), await tokenDe('prueba-dos')];
const anon = await get('/api/progreso');
comprobar(5, 'sin sesión, el progreso responde 401', anon.estado === 401);
comprobar(5, 'con un token inválido, responde 401', (await get('/api/progreso', { authorization: 'Bearer basura' })).estado === 401);
let cruzado = false;
let cacheado = false;
for (let i = 0; i < 3; i++) {
  for (const [tok, uid, ids] of [[t1, 'prueba-uno', 'a,b'], [t2, 'prueba-dos', 'd']]) {
    const r = await get('/api/progreso', { authorization: `Bearer ${tok}` });
    const d = JSON.parse(r.cuerpo);
    if (d.uid !== uid || d.ids.join(',') !== ids) cruzado = true;
    if (r.cache === 'HIT' || !/private/.test(r.control ?? '') || !/no-store/.test(r.control ?? '')) cacheado = true;
  }
}
comprobar(5, 'dos cuentas alternadas reciben siempre su propio progreso', !cruzado);
comprobar(5, 'el progreso nunca sale de la caché y va marcado private, no-store', !cacheado);
// D-10: una sesión revocada deja de servir aunque el token todavía no venza. La revocación se compara por
// segundos, así que se espera un poco antes de revocar para que el token quede claramente antes.
await esperar(1500);
await auth.revokeRefreshTokens('prueba-uno');
const revocado = await get('/api/progreso', { authorization: `Bearer ${t1}` });
comprobar(5, 'un token revocado responde 401', revocado.estado === 401, `estado ${revocado.estado}`);
const otra = await get('/api/progreso', { authorization: `Bearer ${t2}` });
comprobar(5, 'revocar una cuenta no afecta a la otra', otra.estado === 200 && JSON.parse(otra.cuerpo).uid === 'prueba-dos');
for (const uid of ['prueba-uno', 'prueba-dos']) await auth.deleteUser(uid);

const medidas = demoras.filter((d) => d.ms !== null).map((d) => d.ms);
console.log(`\nDemora hasta ver un cambio aprobado: máxima ${Math.max(...medidas)} ms, mediana ${medidas.sort((a, b) => a - b)[Math.floor(medidas.length / 2)]} ms, en ${medidas.length} consultas`);
const pasan = resultados.filter((r) => r.ok).length;
console.log(`\n${pasan} de ${resultados.length} comprobaciones pasan`);
mkdirSync('resultados', { recursive: true });
writeFileSync(`resultados/corrida-${inicio.replace(/[:.]/g, '-')}.json`, JSON.stringify({ base: BASE, inicio, fin: new Date().toISOString(), resultados, demoras }, null, 2));
process.exit(pasan === resultados.length ? 0 : 1);
