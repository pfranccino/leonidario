// Firebase web configuration. It is not secret: it reaches the browser on any site that uses Firebase Auth, and each
// project's authorized domains protect it. Like the server credential (D-10), only the production build uses
// leonidario-prod; local, previews and stg.leonidario.app use leonidario-dev. astro.config.mjs sets
// PUBLIC_FIREBASE_PROJECT at build time.

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

// Written as a condition on the build constant so each build only ships its own configuration.
export const getFirebaseWebConfig = (): FirebaseWebConfig =>
  import.meta.env.PUBLIC_FIREBASE_PROJECT === 'prod'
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
