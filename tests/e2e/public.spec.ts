import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('the public page explains the app and leads to sign-up and sign-in', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'MyFinance', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Veja quanto sobra no mês' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL(/\/myfinance\/criar-conta$/);
  await page.goto('./');
  await page.getByRole('main').getByRole('link', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/myfinance\/entrar$/);
});

test('footer links open privacy and terms', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacidade' }).click();
  await expect(
    page.getByRole('heading', { name: 'Política de Privacidade', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('vicentebrenner10@gmail.com')).toBeVisible();
  await page.getByRole('contentinfo').getByRole('link', { name: 'Termos' }).click();
  await expect(page.getByRole('heading', { name: 'Termos de Uso', level: 1 })).toBeVisible();
});

for (const path of ['./', './privacidade', './termos', './entrar', './criar-conta']) {
  test(`no serious accessibility issues on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  });
}
