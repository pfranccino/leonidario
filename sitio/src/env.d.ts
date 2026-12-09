interface ImportMetaEnv {
  /** Huella del contenido publicado, calculada en astro.config.mjs. */
  readonly PUBLIC_VERSION: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
