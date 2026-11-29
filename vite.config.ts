import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const fromHere = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

export default defineConfig(({ mode }) => {
  // GitHub Pages project sites live under /<repo>/. The deploy workflow injects
  // BASE_PATH (e.g. "/app/"); local dev falls back to the site root.
  const env = loadEnv(mode, '.', 'BASE_');

  return {
    base: env.BASE_PATH || '/',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@ui-engine': fromHere('./src/ui-engine'),
        '@ui-host': fromHere('./src/ui-host'),
        '@demo': fromHere('./src/demo'),
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test-setup.ts'],
      css: true,
      testTimeout: 30000,
      pool: 'forks',
    },
  };
});
