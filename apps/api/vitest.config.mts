import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/main.ts', 'src/**/*.module.ts', 'src/**/*.controller.ts'],
      thresholds: { lines: 70, functions: 70, branches: 70 },
    },
  },
  resolve: {
    alias: {
      '@hemocore/shared': resolve(__dirname, '../../packages/shared/src/index.ts'),
      '@hemocore/database': resolve(__dirname, '../../packages/database/src/index.ts'),
    },
  },
});
