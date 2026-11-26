// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // proto/: protótipos descartáveis (ex.: L0 do canvas), fora do produto.
  { ignores: ['**/node_modules/**', '**/dist/**', '**/coverage/**', '**/out/**', 'proto/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-console': ['error', { allow: ['error', 'warn'] }],
    },
  },
  {
    // A CLI escreve em stdout de propósito.
    files: ['packages/cli/src/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
);
