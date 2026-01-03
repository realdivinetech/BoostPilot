import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.tsx'],
    globals: true,
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    maxConcurrency: 1,
    fileParallelism: false,
    pool: 'forks',
    forks: {
      execArgv: ['--max-old-space-size=8192'],
      singleFork: true,
    },
  },
});
