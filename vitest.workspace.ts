import { defineWorkspace } from 'vitest/config';

export default defineWorkspace([
  {
    test: {
      name: 'web',
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
      exclude: ['node_modules/**', 'dist/**'],
    },
  },
  {
    test: {
      name: 'api',
      environment: 'node',
      include: ['server/**/*.test.ts'],
      exclude: ['node_modules/**', 'dist/**'],
    },
  },
]);

