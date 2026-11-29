import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const api = `http://localhost:${process.env.PORT ?? 8787}`;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': api,
      '/uploads': api,
      '/healthz': api,
      '/readyz': api,
    },
  },
  build: { outDir: 'dist', sourcemap: false },
  test: {
    include: ['server/test/**/*.test.ts'],
    environment: 'node',
    env: {
      APP_ENV: 'test',
      LOG_LEVEL: 'error',
      ADMIN_PASSWORD: 'test-password',
      KODEDLABS_URL: 'https://kodedlabs.test',
      KODEDLABS_SERVICE_ID: 'svc_test',
      KODEDLABS_INGEST_TOKEN: 'test-ingest-token',
    },
  },
} as any);
