import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [react(), tailwindcss(), {
      name: 'api-served-by-web-application',
      configureServer(server) {
        server.middlewares.use('/api', (_request, response) => {
          response.statusCode = 404;
          response.end();
        });
      },
    }],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: {
      rollupOptions: { output: { manualChunks(id) {
        if (id.includes('/node_modules/zod/')) return 'schema-validation';
        if (id.includes('/src/locales/')) return 'localization';
      } } },
    },
    server: {
      watch: { ignored: /(^|[\\/])\.local(?:[\\/]|$)/ },

    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./tests/setup.ts'],
      include: ['tests/**/*.test.{ts,tsx}'],
    },
});
