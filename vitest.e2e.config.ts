import { defineConfig } from 'vitest/config';

/** E2E da janela (Playwright + Electron). Rode com `pnpm test:e2e`, que monta o app antes. */
export default defineConfig({
  test: {
    include: ['e2e/**/*.e2e.test.ts'],
    environment: 'node',
    testTimeout: 120_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
