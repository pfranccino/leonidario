import { defineConfig } from 'vitest/config';

// Dos grupos: "unidad" corre en cualquier lado; "reglas" necesita el emulador de Firestore
// (npm run test:reglas lo levanta) y Java 21 o más nuevo.
export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unidad', include: ['pruebas/unidad/**/*.test.ts'] } },
      { test: { name: 'reglas', include: ['pruebas/reglas/**/*.test.ts'], testTimeout: 20_000 } },
    ],
  },
});
