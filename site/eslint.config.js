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
  // Startup scripts the page loads as they are, before painting (CSP without inline scripts).
  { files: ['public/boot/**/*.js'], languageOptions: { globals: globals.browser, sourceType: 'script' } },
  { files: ['public/sw.js'], languageOptions: { globals: globals.serviceworker } },
  // The progress protocol (D-22) keeps records keyed by sticker id: deleting by key is its normal operation.
  { files: ['src/domain/progress/**/*.ts'], rules: { '@typescript-eslint/no-dynamic-delete': 'off' } },
];
