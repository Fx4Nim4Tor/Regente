import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts', 'apps/*/src/**/*.test.ts'],
    environment: 'node',
    // PTYs no Windows são lentos para subir; testes de integração ajustam o próprio timeout.
    testTimeout: 10_000,
  },
});
