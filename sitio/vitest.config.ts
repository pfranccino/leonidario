import { defineConfig } from 'vitest/config';

// Dos grupos: "unidad" corre en cualquier lado; "emulador" necesita el emulador de Firestore
// (npm run test:reglas lo levanta): reglas y respaldo y Java 21 o más nuevo.
export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unidad', include: ['pruebas/unidad/**/*.test.ts'] } },
      { test: { name: 'emulador', include: ['pruebas/emulador/**/*.test.ts'], testTimeout: 20_000 } },
    ],
  },
});
