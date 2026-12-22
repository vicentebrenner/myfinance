// Prints do README com os dados fictícios da demonstração.
// Uso: com `npm run db:start` e `npm run dev` rodando, `npm run screenshots`.
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const BASE = process.env.SCREENSHOTS_URL ?? 'http://localhost:5173/myfinance/';
const OUT = 'docs/screenshots';
const DEVICES = {
  computador: {
    options: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 },
    light: ['inicio', 'lancamentos'],
    dark: ['historico'],
  },
  celular: {
    options: { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true },
    light: ['fixos', 'orcamento'],
    dark: ['inicio', 'caixinhas', 'proximos-meses'],
  },
};

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();

async function shoot(locale, device) {
  const { options, ...themes } = DEVICES[device];
  const context = await browser.newContext({ ...options, locale });
  const page = await context.newPage();
  await page.goto(BASE);
  await page.getByRole('link', { name: /Testar sem conta|Try without/ }).click();
  await page.waitForURL(/\/inicio$/, { timeout: 20_000 });
  await page.getByRole('button', { name: /Começar|Start/ }).click();
  const shots = {};
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page.goto(new URL('configuracoes', BASE).href);
      await page.getByRole('button', { name: /Escuro|Dark/ }).click();
      await page.waitForLoadState('networkidle');
    }
    for (const path of themes[theme]) {
      await page.goto(new URL(path, BASE).href);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);
      shots[path] = await page.screenshot();
    }
  }
  await context.close();
  return shots;
}

async function cover(desktop, phone) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 760 },
    deviceScaleFactor: 1.5,
  });
  const src = (png) => `data:image/png;base64,${png.toString('base64')}`;
  await page.setContent(`<style>
    body { margin: 0; height: 760px; overflow: hidden; position: relative;
      background: linear-gradient(135deg, #2f8f5b, #1e5a3c 45%, #0f2e1f); }
    img { position: absolute; display: block; }
    .desktop { left: 70px; top: 70px; width: 992px; border-radius: 14px;
      box-shadow: 0 30px 70px #0007; }
    .phone { right: 70px; top: 128px; width: 268px; border-radius: 36px;
      border: 8px solid #0b110e; box-shadow: 0 30px 70px #000a; }
  </style><img class="desktop" src="${src(desktop)}"><img class="phone" src="${src(phone)}">`);
  await page.waitForFunction(() => [...document.images].every((image) => image.complete));
  const png = await page.screenshot();
  await page.close();
  return png;
}

async function save(png, name) {
  await sharp(png).webp({ quality: 82 }).toFile(`${OUT}/${name}.webp`);
  console.log(name);
}

await Promise.all(
  ['pt-BR', 'en-US'].map(async (locale) => {
    const suffix = locale === 'en-US' ? '-en' : '';
    const desktop = await shoot(locale, 'computador');
    const phone = await shoot(locale, 'celular');
    await save(await cover(desktop.inicio, phone.inicio), `capa${suffix}`);
    for (const path of ['lancamentos', 'historico']) await save(desktop[path], `${path}${suffix}`);
    for (const path of ['fixos', 'orcamento', 'caixinhas', 'proximos-meses'])
      await save(phone[path], `${path}${suffix}`);
  }),
);
await browser.close();
