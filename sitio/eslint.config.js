import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';
import globals from 'globals';

export default [
  { ignores: ['dist/', '.vercel/', '.astro/', 'node_modules/'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  ...astro.configs.recommended,
  { files: ['*.config.{js,mjs,ts}', 'scripts/**/*.mjs'], languageOptions: { globals: globals.node } },
  // Scripts de arranque que la página carga tal cual, antes de pintar (CSP sin scripts en línea).
  { files: ['public/arranque/**/*.js'], languageOptions: { globals: globals.browser, sourceType: 'script' } },
  // El protocolo del progreso (D-22) guarda registros por id de lámina: borrar por clave es su operación normal.
  { files: ['src/lib/progreso/**/*.ts'], rules: { '@typescript-eslint/no-dynamic-delete': 'off' } },
];
