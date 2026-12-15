// Helpers shared by the emulator tests: each file empties the emulators before every test.
const PROJECT_ID = 'demo-leonidario';

export async function clearFirestoreEmulator(): Promise<void> {
  await fetch(
    `http://${process.env['FIRESTORE_EMULATOR_HOST']}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: 'DELETE' },
  );
}

export async function clearAuthEmulator(): Promise<void> {
  await fetch(`http://${process.env['FIREBASE_AUTH_EMULATOR_HOST']}/emulator/v1/projects/${PROJECT_ID}/accounts`, {
    method: 'DELETE',
  });
}
