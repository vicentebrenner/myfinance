import { defineConfig } from 'vitest/config';

// Testes contra o Supabase local (npm run db:start antes).
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/api/**/*.test.ts'],
    testTimeout: 20_000,
  },
});
