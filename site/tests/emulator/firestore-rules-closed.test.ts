import { readFileSync } from 'node:fs';
import { assertFails, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

// D-09: no client reads or writes Firestore, with or without a session, not even its own documents.
// The collections are the ones in the plan (PLAN.md, "Modelo de datos"); the rule also covers ones that do not exist yet.
const COLLECTIONS = [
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

let testEnvironment: RulesTestEnvironment;
beforeAll(async () => {
  testEnvironment = await initializeTestEnvironment({
    projectId: 'demo-leonidario',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
afterAll(async () => testEnvironment?.cleanup());
beforeEach(async () => {
  await testEnvironment.clearFirestore();
  // Data seeded bypassing the rules, as the Admin SDK would.
  await testEnvironment.withSecurityRulesDisabled(async (context) => {
    for (const collectionName of COLLECTIONS) {
      await setDoc(doc(context.firestore(), collectionName, 'ana'), { dueno: 'ana' });
    }
    // The real role lives in usuarios/{uid} (D-09), not in a custom claim.
    await setDoc(doc(context.firestore(), 'usuarios', 'mod'), { rol: 'moderador' });
  });
});

describe.each([
  ['without a session', () => testEnvironment.unauthenticatedContext()],
  ['with a session', () => testEnvironment.authenticatedContext('ana')],
  ['with a moderator session (role in usuarios/mod)', () => testEnvironment.authenticatedContext('mod')],
  ['with a moderator custom claim', () => testEnvironment.authenticatedContext('other', { rol: 'moderador' })],
])('%s', (_description, createContext) => {
  it.each(COLLECTIONS)('cannot read or list %s', async (collectionName) => {
    const firestore = createContext().firestore();
    await assertFails(getDoc(doc(firestore, collectionName, 'ana')));
    await assertFails(getDocs(collection(firestore, collectionName)));
  });
  it.each(COLLECTIONS)('cannot create, change or delete in %s', async (collectionName) => {
    const firestore = createContext().firestore();
    await assertFails(setDoc(doc(firestore, collectionName, 'new'), { x: 1 }));
    await assertFails(setDoc(doc(firestore, collectionName, 'ana'), { dueno: 'ana', x: 1 }));
    await assertFails(deleteDoc(doc(firestore, collectionName, 'ana')));
  });
});
