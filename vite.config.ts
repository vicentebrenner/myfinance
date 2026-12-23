import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const auth = new URL(
    loadEnv(mode, process.cwd(), 'AUTH_').AUTH_URL ?? 'http://localhost:54323/auth',
  );
  const proxy = {
    '/api/auth': {
      target: auth.origin,
      changeOrigin: true,
      rewrite: (path: string) => path.replace('/api/auth', auth.pathname),
    },
  };
  return {
    server: { proxy },
    preview: { proxy },
    base: '/myfinance/',
    // Os arquivos ficam em dist/myfinance: o Worker serve dist e o caminho é o mesmo do endereço antigo.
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
  };
});
