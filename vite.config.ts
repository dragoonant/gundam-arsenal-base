import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        sounds: resolve(__dirname, 'sounds.html'),
      },
      output: {
        manualChunks: {
          three: ['three', 'meshoptimizer'],
        },
      },
    },
  },
  server: {
    port: 5187,
    strictPort: false,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 30000,
  },
});
