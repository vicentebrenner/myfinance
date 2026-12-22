import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config.ts';

// Os outros navegadores, para rodar antes de publicar uma versão: `npm run test:browsers`.
export default defineConfig({
  ...base,
  // A varredura de acessibilidade demora mais neles.
  timeout: 120_000,
  expect: { timeout: 20_000 },
  projects: [
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
    { name: 'ipad', use: { ...devices['iPad Mini'] } },
    { name: 'edge', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
  ],
});
