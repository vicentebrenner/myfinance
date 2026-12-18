// Prints do README com os dados fictícios da demonstração.
// Uso: com `npx supabase start` e `npm run dev` rodando, `npm run screenshots`.
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const BASE = process.env.SCREENSHOTS_URL ?? 'http://localhost:5173/myfinance/';
const OUT = 'docs/screenshots';
const VIEWPORTS = {
  celular: { width: 375, height: 812, deviceScaleFactor: 2, isMobile: true },
  computador: { width: 1280, height: 800, deviceScaleFactor: 1 },
};
const PAGES = { inicio: 'inicio', lancamentos: 'lancamentos' };

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const RUNS = ['pt-BR', 'en-US'].flatMap((locale) =>
  Object.entries(VIEWPORTS).map((v) => [locale, ...v]),
);
for (const [locale, device, viewport] of RUNS) {
  for (const scheme of ['light', 'dark']) {
    const { width, height, ...options } = viewport;
    const context = await browser.newContext({
      viewport: { width, height },
      ...options,
      locale,
    });
    const page = await context.newPage();
    await page.goto(BASE);
    await page.getByRole('link', { name: /Testar sem conta|Try without/ }).click();
    await page.waitForURL(/\/inicio$/, { timeout: 20_000 });
    await page.getByRole('button', { name: /Começar|Start/ }).click();
    if (scheme === 'dark') {
      await page.goto(new URL('configuracoes', BASE).href);
      await page.getByRole('button', { name: /Escuro|Dark/ }).click();
      await page.waitForLoadState('networkidle');
    }
    for (const [name, path] of Object.entries(PAGES)) {
      await page.goto(new URL(path, BASE).href);
      await page.waitForLoadState('networkidle');
      const png = await page.screenshot();
      const file = `${OUT}/${name}-${scheme === 'light' ? 'claro' : 'escuro'}-${device}${locale === 'en-US' ? '-en' : ''}.webp`;
      await sharp(png).webp({ quality: 80 }).toFile(file);
      console.log(file);
    }
    await context.close();
  }
}
await browser.close();
