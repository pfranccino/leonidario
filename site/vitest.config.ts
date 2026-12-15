import { defineConfig } from 'vitest/config';

// Two groups: "unit" runs anywhere; "emulator" needs the Firestore and Auth emulators (npm run test:emulator starts
// them, and they need Java 21 or newer).
export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] } },
      // The files share one emulator and each one empties it: they run one at a time so they do not collide.
      {
        test: {
          name: 'emulator',
          include: ['tests/emulator/**/*.test.ts'],
          testTimeout: 20_000,
          fileParallelism: false,
        },
      },
    ],
  },
});
