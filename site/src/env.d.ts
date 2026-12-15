interface ImportMetaEnv {
  /** Fingerprint of the published content, computed in astro.config.mjs. */
  readonly PUBLIC_VERSION: string;
  /** 'prod' only in Vercel's production build; otherwise 'dev' (astro.config.mjs). */
  readonly PUBLIC_FIREBASE_PROJECT: 'dev' | 'prod';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
