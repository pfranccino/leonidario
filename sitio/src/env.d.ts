interface ImportMetaEnv {
  /** Huella del contenido publicado, calculada en astro.config.mjs. */
  readonly PUBLIC_VERSION: string;
  /** 'prod' solo en la compilación de producción de Vercel; si no, 'dev' (astro.config.mjs). */
  readonly PUBLIC_FIREBASE_PROYECTO: 'dev' | 'prod';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
