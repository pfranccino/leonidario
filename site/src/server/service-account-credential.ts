// Fixed rule from D-10: previews and local development use only the development Firebase and never hold production
// credentials. It is checked when the credential is loaded, not by convention.

export const DEV_PROJECT_ID = 'leonidario-dev';
export const PROD_PROJECT_ID = 'leonidario-prod';

export type DeploymentEnvironment = 'production' | 'preview' | 'development';

type EnvironmentVariables = Record<string, string | undefined>;

export function isProjectAllowed(environment: DeploymentEnvironment, projectId: string): boolean {
  if (environment === 'production') return projectId === PROD_PROJECT_ID;
  return projectId === DEV_PROJECT_ID;
}

export function currentEnvironment(variables: EnvironmentVariables): DeploymentEnvironment {
  const vercelEnvironment = variables['VERCEL_ENV'];
  return vercelEnvironment === 'production' || vercelEnvironment === 'preview' ? vercelEnvironment : 'development';
}

export type ServiceAccountKey = { project_id: string } & Record<string, unknown>;

/** Reads the key from the variable and rejects it if it does not belong to the environment. Returns the object for cert(). */
export function readServiceAccountKey(variables: EnvironmentVariables): ServiceAccountKey {
  const keyJson = variables['FIREBASE_SERVICE_ACCOUNT'];
  if (!keyJson) throw new Error('Falta FIREBASE_SERVICE_ACCOUNT');
  let parsedKey: unknown;
  try {
    parsedKey = JSON.parse(keyJson);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT no es JSON válido');
  }
  const hasProjectId =
    typeof parsedKey === 'object' &&
    parsedKey !== null &&
    typeof (parsedKey as { project_id?: unknown }).project_id === 'string';
  if (!hasProjectId) throw new Error('FIREBASE_SERVICE_ACCOUNT no trae project_id');
  const serviceAccountKey = parsedKey as ServiceAccountKey;
  const environment = currentEnvironment(variables);
  if (!isProjectAllowed(environment, serviceAccountKey.project_id)) {
    throw new Error(`Credencial de ${serviceAccountKey.project_id} rechazada en el entorno ${environment}`);
  }
  return serviceAccountKey;
}
