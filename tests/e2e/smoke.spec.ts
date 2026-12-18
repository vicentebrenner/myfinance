import { expect, test } from '@playwright/test';

test('home loads under /myfinance/', async ({ page }) => {
  await page.goto('./');
  await expect(
    page.getByRole('heading', { level: 1, name: /Saiba quanto vai sobrar/ }),
  ).toBeVisible();
});

test('deep link renders in-app NotFound', async ({ page }) => {
  await page.goto('./nao-existe');
  await expect(page.getByText('Página não encontrada')).toBeVisible();
});

test('the theme is light even when the system is dark', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark' });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4173/myfinance/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  await ctx.close();
});
