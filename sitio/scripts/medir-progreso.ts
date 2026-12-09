// Mide el formato del progreso en la cuenta (D-22) con los ids reales: tamaño del documento según la fórmula de
// Firestore y bytes que viajan en la descarga, sin y con compresión. Uso: npx tsx scripts/medir-progreso.ts
// https://firebase.google.com/docs/firestore/storage-size
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { codificar, type DocProgreso, type Dispositivo } from '../src/lib/progreso/protocolo';

const datos = JSON.parse(readFileSync('src/datos/leonida.json', 'utf8')) as { puntos: [string][] };
const ids = datos.puntos.map(([id]) => id);

// Tamaño según Firestore: cadena = bytes UTF-8 + 1; entero = 8; booleano = 1; mapa = suma de sus campos;
// arreglo = suma de sus valores; cada campo suma su nombre (bytes + 1). Documento = nombre + 32 + campos.
function tamano(v: unknown): number {
  if (typeof v === 'string') return Buffer.byteLength(v) + 1;
  if (typeof v === 'number') return 8;
  if (typeof v === 'boolean' || v === null) return 1;
  if (Array.isArray(v)) return v.reduce((n: number, x) => n + tamano(x), 0);
  if (typeof v === 'object')
    return Object.entries(v as object).reduce((n, [k, x]) => n + Buffer.byteLength(k) + 1 + tamano(x), 0);
  return 0;
}
const tamanoDoc = (uid: string, doc: object) => Buffer.byteLength(`progreso/${uid}`) + 1 + 16 + 32 + tamano(doc);

function documento(pegadas: number, revMax: number, dispositivos: number, opsPorResultado: number): DocProgreso {
  const e: Record<string, number> = {};
  ids.slice(0, pegadas).forEach((id, i) => (e[id] = codificar(1 + (i % revMax), 1)));
  const disp: Record<string, Dispositivo> = {};
  for (let d = 0; d < dispositivos; d++) {
    disp[`dispositivo-${String(d).padStart(16, '0')}`] = {
      seq: 1000 + d,
      visto: Date.now(),
      res: {
        epoca: 0,
        seq: 1000 + d,
        ops: ids.slice(0, opsPorResultado).map((id) => ({ id, r: 'ok' as const, rev: 2 })),
      },
    };
  }
  return { v: 1, epoca: 0, e, disp };
}

const casos: [string, DocProgreso][] = [
  ['Chico: 50 pegadas, 1 dispositivo, lotes de 5', documento(50, 1, 1, 5)],
  ['Mediano: 1.000 pegadas, revisiones hasta 3, 3 dispositivos, lotes de 20', documento(1000, 3, 3, 20)],
  ['Completo: 9.471, revisiones hasta 5, 10 dispositivos, lotes de 50', documento(ids.length, 5, 10, 50)],
  ['Peor caso: 9.471, revisiones hasta 50, 10 dispositivos con lotes de 500', documento(ids.length, 50, 10, 500)],
];

const kb = (n: number) => `${(n / 1024).toFixed(1)} KiB`;
console.log('| Caso | Documento en Firestore | Descarga (JSON) | Descarga comprimida |');
console.log('|---|---:|---:|---:|');
for (const [nombre, doc] of casos) {
  const vista = JSON.stringify({ epoca: doc.epoca, e: doc.e });
  console.log(
    `| ${nombre} | ${kb(tamanoDoc('x'.repeat(28), { ...doc, ritmo: { minuto: 1, n: 1 } }))} | ${kb(Buffer.byteLength(vista))} | ${kb(gzipSync(vista).length)} |`,
  );
}
console.log(`\nLímite de Firestore: 1.024 KiB por documento. Ids en los datos: ${ids.length}.`);
