import { expect, test } from '@playwright/test';

const PROD_URL = process.env.PROD_URL ?? 'https://myfinance.vicentebrenner.com/';

test('deep link and reload work in production', async ({ page }) => {
  await page.goto(`${PROD_URL}nao-existe`);
  await expect(page.getByText('Página não encontrada')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Página não encontrada')).toBeVisible();
});

test('security and cache headers are present', async ({ request, page }) => {
  const res = await request.get(PROD_URL);
  const headers = res.headers();
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['strict-transport-security']).toBe('max-age=31536000');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['cross-origin-opener-policy']).toBe('same-origin');

  await page.goto(PROD_URL);
  const asset = await page.locator('script[type=module]').first().getAttribute('src');
  const js = await request.get(new URL(asset!, PROD_URL).toString());
  expect(js.headers()['cache-control']).toContain('immutable');
});

test('link preview image and sitemap are live', async ({ request, page }) => {
  await page.goto(PROD_URL);
  const image = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect((await request.get(image!)).headers()['content-type']).toBe('image/jpeg');
  const sitemap = await request.get(`${PROD_URL}sitemap.xml`);
  expect(sitemap.headers()['content-type']).toContain('xml');
});

test('search and browser files are live and unknown pages answer 404', async ({ request }) => {
  const robots = await request.get(`${PROD_URL}robots.txt`);
  expect(await robots.text()).toContain(
    'Sitemap: https://myfinance.vicentebrenner.com/sitemap.xml',
  );
  const icon = await request.get(`${PROD_URL}favicon.ico`);
  expect(icon.headers()['content-type']).toMatch(/^image\//);
  for (const path of ['', 'entrar', 'inicio', 'caixinhas/1'])
    expect((await request.get(PROD_URL + path)).status(), path).toBe(200);
  for (const path of ['nao-existe', 'nao-existe.js'])
    expect((await request.get(PROD_URL + path)).status(), path).toBe(404);
});

test('the old address leads to the new one', async ({ request }) => {
  const res = await request.get('https://vicentebrenner.com/myfinance/entrar?a=1', {
    maxRedirects: 0,
  });
  expect(res.status()).toBe(301);
  expect(res.headers().location).toBe('https://myfinance.vicentebrenner.com/entrar?a=1');
});

test('the address without the final slash opens the app', async ({ page }) => {
  await page.goto(PROD_URL.replace(/\/$/, ''));
  await expect(page).toHaveURL(PROD_URL);
  await expect(
    page.getByRole('heading', { level: 1, name: /Saiba quanto vai sobrar/ }),
  ).toBeVisible();
});

test('the account screens are live and load without CSP errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    // O script do botão do Google tenta estilos inline e a CSP barra: não é nosso.
    if (m.type() === 'error' && !m.location().url.startsWith('https://accounts.google.com/'))
      errors.push(m.text());
  });
  await page.goto(`${PROD_URL}entrar`);
  await expect(page.getByRole('heading', { name: 'Entrar', level: 1 })).toBeVisible();
  await page.goto(`${PROD_URL}criar-conta`);
  await expect(page.getByRole('heading', { name: 'Criar conta', level: 1 })).toBeVisible();
  expect(errors.filter((e) => e.includes('Content Security Policy'))).toEqual([]);
});
