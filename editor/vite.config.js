// vite.config.js

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  plugins: [react(), tailwindcss()],
  test: {
    include: ['src/**/__tests__/**/*.test.{js,jsx}'],
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.js'],
    // Testing Library only registers its automatic between-test DOM cleanup
    // when globals are enabled; without it, renders pile up in the same
    // document and queries match elements from earlier tests.
    globals: true,
  },
  server: {
    // The editor imports the notes in docs/ and the server's validation rules, which are
    // outside its own folder.
    fs: {
      allow: [
        __dirname,
        ...[
          'docs',
          'server/src/validation.js',
          'server/src/content.js',
          'server/src/headings.js',
          'server/src/tables.js',
          'server/src/pipeline/backgrounds.js',
        ].map((file) => path.resolve(__dirname, '..', file)),
      ],
    },
    proxy: {
      '/auth': 'http://localhost:3000',
      '/editor': 'http://localhost:3000',
      '/preview': 'http://localhost:3000',
      '/api': 'http://localhost:3000',
      '/assets': 'http://localhost:3000',
      '/uploads': 'http://localhost:3000',
    },
  },
});
