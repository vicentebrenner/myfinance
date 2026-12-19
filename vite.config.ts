import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  base: '/myfinance/',
  // Os arquivos ficam em dist/myfinance: o Render serve dist e o caminho é o mesmo do domínio.
  // O mapa deixa o Sentry apontar o arquivo e a linha originais.
  build: {
    outDir: 'dist/myfinance',
    emptyOutDir: true,
    sourcemap: true,
    rolldownOptions: { output: { sourcemapExcludeSources: true } },
  },
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'infra/**/*.test.ts', 'scripts/**/*.test.ts'],
    setupFiles: ['src/test/setup.ts'],
    // Telas lazy são transformadas na primeira visita; com a máquina ocupada, 5 s não bastavam.
    testTimeout: 15000,
  },
});
