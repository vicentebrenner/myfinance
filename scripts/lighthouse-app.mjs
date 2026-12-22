// Lighthouse do Início logado, com dados: entra pela demonstração e mede /inicio.
// Roda depois do e2e (build em dist/ apontando para o ambiente local). O lhci mede a página pública.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import lighthouse from 'lighthouse';

const BASE = 'http://localhost:4173/myfinance/';
const DEBUG_PORT = 9223;
const RUNS = 3;

async function waitForServer(url) {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // ainda subindo
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`servidor não respondeu em ${url}`);
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const server = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', 'preview', '--port', '4173', '--strictPort'],
  { stdio: 'ignore' },
);
let failed = false;
try {
  await waitForServer(BASE);
  // Contexto persistente = contexto padrão do Chrome: o Lighthouse abre a aba nele e vê a sessão.
  const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'lh-')), {
    locale: 'pt-BR',
    args: [`--remote-debugging-port=${DEBUG_PORT}`],
  });
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(`${BASE}demonstracao`);
  await page.waitForURL(/\/inicio$/, { timeout: 30_000 });
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.getByText('Sobra prevista').waitFor();

  const runs = [];
  for (let i = 0; i < RUNS; i++) {
    const { lhr } = await lighthouse(`${BASE}inicio`, {
      port: DEBUG_PORT,
      output: 'json',
      logLevel: 'error',
      onlyCategories: ['performance', 'accessibility', 'best-practices'],
      disableStorageReset: true,
    });
    runs.push({
      url: lhr.finalDisplayedUrl,
      performance: lhr.categories.performance.score,
      accessibility: lhr.categories.accessibility.score,
    });
  }
  await context.close();

  console.table(runs);
  const performance = median(runs.map((r) => r.performance));
  const accessibility = Math.min(...runs.map((r) => r.accessibility));
  if (runs.some((r) => !r.url.endsWith('/inicio'))) {
    console.error('O Lighthouse não ficou no Início (a sessão se perdeu).');
    failed = true;
  }
  if (performance < 0.9) {
    console.error(`Performance do Início (mediana) ${performance} < 0.9`);
    failed = true;
  }
  if (accessibility < 0.9) {
    console.error(`Acessibilidade do Início ${accessibility} < 0.9`);
    failed = true;
  }
} finally {
  server.kill();
}
process.exit(failed ? 1 : 0);
