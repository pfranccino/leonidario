// Firestore collection names. They are stored data: they stay in Spanish on purpose, renaming one would orphan every
// document already saved.
export const USERS_COLLECTION = 'usuarios';
export const PROGRESS_COLLECTION = 'progreso';
export const AUDIT_COLLECTION = 'auditoria';
export const CONFIG_COLLECTION = 'config';

/** Field set on usuarios/{uid} and progreso/{uid} while an account is being deleted. */
export const DELETING_FIELD = 'borrando';
