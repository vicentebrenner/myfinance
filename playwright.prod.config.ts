import { defineConfig } from '@playwright/test';

// Teste de fumaça contra produção, só sob demanda: npm run test:prod
export default defineConfig({
  testDir: 'tests/smoke',
  reporter: 'list',
  use: { viewport: { width: 1280, height: 800 }, locale: 'pt-BR' },
});
