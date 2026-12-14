import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/e2e/**/*.e2e-spec.ts'],
    // The first run may pull postgres:18-alpine and start a container per file.
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
