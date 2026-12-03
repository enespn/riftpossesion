import { defineConfig } from 'vitest/config';

// Real PostgreSQL (DATABASE_URL), isolated per-run schema. Skipped automatically without DATABASE_URL.
export default defineConfig({
  test: {
    include: ['test/integration/**/*.test.js'],
    testTimeout: 60000,
    hookTimeout: 60000,
    fileParallelism: false,
  },
});
