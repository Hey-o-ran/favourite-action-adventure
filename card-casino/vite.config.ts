import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    // Runs before each test file. See src/test-setup.ts for why `localStorage` needs fixing on Node 25 and later.
    setupFiles: ['./src/test-setup.ts'],
    // Screens with many clicks can take a few seconds when the whole suite runs at once.
    testTimeout: 15_000,
    // Fewer test workers at once, so the timing-sensitive tests are not starved on a busy machine or CI runner.
    poolOptions: { forks: { maxForks: 3, minForks: 1 } },
  },
});
