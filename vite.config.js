import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({ mode }) => ({
  base: loadEnv(mode, process.cwd(), 'VITE_').VITE_BASE_PATH || '/',
  plugins: [vue()],
  // External volumes do not always forward native filesystem change events.
  server: {
    host: '0.0.0.0',
    watch: { usePolling: true, interval: 300 },
  },
  preview: { host: '0.0.0.0' },
  resolve: { alias: { '@': new URL('./src', import.meta.url).pathname } },
  test: {
    include: ['test/*.test.js'],
    environment: 'jsdom',
    setupFiles: ['./test/setup.js'],
    restoreMocks: true,
    env: { VITE_API_BASE_URL: 'http://localhost/api' },
  },
}));
