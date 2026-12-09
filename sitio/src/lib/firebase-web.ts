// Configuración web de Firebase. No es secreta: viaja al navegador en cualquier sitio que use Firebase Auth, y la
// protegen los dominios autorizados de cada proyecto. Igual que la credencial del servidor (D-10), solo la
// compilación de producción usa leonidario-prod; local, vistas previas y stg.leonidario.app usan leonidario-dev.
// astro.config.mjs fija PUBLIC_FIREBASE_PROYECTO al compilar.

export interface ConfiguracionWeb {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

// Escrito como condición sobre la constante de compilación para que cada compilación lleve solo su configuración.
export const configuracionWeb = (): ConfiguracionWeb =>
  import.meta.env.PUBLIC_FIREBASE_PROYECTO === 'prod'
    ? {
        apiKey: 'AIzaSyAuK59LzCWmfADoGLm9ICs8LT9pepl8IvU',
        authDomain: 'leonidario-prod.firebaseapp.com',
        projectId: 'leonidario-prod',
        appId: '1:17757605470:web:df8f1788229aac180eaecf',
      }
    : {
        apiKey: 'AIzaSyBmFx7xREE8P7trUulPjJchGkwTy-9WV4Q',
        authDomain: 'leonidario-dev.firebaseapp.com',
        projectId: 'leonidario-dev',
        appId: '1:129598657578:web:c20e37a7c740eef74c5f53',
      };
