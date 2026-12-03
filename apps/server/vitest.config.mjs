import { defineConfig, configDefaults } from 'vitest/config';

// `npm test`: unit tests only (memory repositories, no network). Integration tests run via `npm run test:integration`.
export default defineConfig({
  test: {
    include: ['test/**/*.test.js'],
    exclude: [...configDefaults.exclude, 'test/integration/**'],
  },
});
