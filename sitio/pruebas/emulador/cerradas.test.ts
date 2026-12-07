import { readFileSync } from 'node:fs';
import { assertFails, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

// D-09: ningún cliente lee ni escribe Firestore, tenga sesión o no, ni siquiera sus propios documentos.
// Las colecciones son las del plan (PLAN.md, "Modelo de datos"); la regla cubre también las que no existen aún.
const COLECCIONES = [
  'pois',
  'indice',
  'indice_v',
  'progreso',
  'aportes',
  'usuarios',
  'auditoria',
  'moderacion',
  'cualquier-otra',
];

let entorno: RulesTestEnvironment;
beforeAll(async () => {
  entorno = await initializeTestEnvironment({
    projectId: 'demo-leonidario',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
afterAll(async () => entorno?.cleanup());
beforeEach(async () => {
  await entorno.clearFirestore();
  // Datos sembrados saltándose las reglas, como lo haría el Admin SDK.
  await entorno.withSecurityRulesDisabled(async (ctx) => {
    for (const c of COLECCIONES) await setDoc(doc(ctx.firestore(), c, 'ana'), { dueno: 'ana' });
    // El rol real vive en usuarios/{uid} (D-09), no en un custom claim.
    await setDoc(doc(ctx.firestore(), 'usuarios', 'mod'), { rol: 'moderador' });
  });
});

describe.each([
  ['sin sesión', () => entorno.unauthenticatedContext()],
  ['con sesión', () => entorno.authenticatedContext('ana')],
  ['con sesión de moderador (rol en usuarios/mod)', () => entorno.authenticatedContext('mod')],
  ['con un custom claim de moderador', () => entorno.authenticatedContext('otro', { rol: 'moderador' })],
])('%s', (_nombre, contexto) => {
  it.each(COLECCIONES)('no lee ni lista %s', async (c) => {
    const db = contexto().firestore();
    await assertFails(getDoc(doc(db, c, 'ana')));
    await assertFails(getDocs(collection(db, c)));
  });
  it.each(COLECCIONES)('no crea, cambia ni borra en %s', async (c) => {
    const db = contexto().firestore();
    await assertFails(setDoc(doc(db, c, 'nuevo'), { x: 1 }));
    await assertFails(setDoc(doc(db, c, 'ana'), { dueno: 'ana', x: 1 }));
    await assertFails(deleteDoc(doc(db, c, 'ana')));
  });
});
