import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { newEmail, signUp } from './helpers';
import { latestLinkFor } from './mailpit';

test('the landing page leads to sign-up, sign-in, terms and privacy', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('main').getByRole('link', { name: 'Criar conta grátis' }).first().click();
  await expect(page).toHaveURL(/\/myfinance\/criar-conta$/);
  await page.getByRole('banner').getByRole('link', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/myfinance\/entrar$/);
  await page.goto('./');
  await page.getByRole('main').getByRole('link', { name: 'Privacidade' }).click();
  await expect(
    page.getByRole('heading', { name: 'Política de Privacidade', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('contato@vicentebrenner.com')).toBeVisible();
  await page.getByRole('link', { name: 'Termos' }).click();
  await expect(page.getByRole('heading', { name: 'Termos de Uso', level: 1 })).toBeVisible();
});

test('the simulator numbers reach the first access', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('Quanto entra por mês').fill('500000');
  await expect(page.getByText('R$ 2.700,00')).toBeVisible();
  await page.getByRole('button', { name: 'Criar conta com esses valores' }).click();
  const email = newEmail();
  await signUp(page, email);
  await page.goto(await latestLinkFor(email));
  await expect(page.getByLabel('Renda mensal')).toHaveValue('5.000,00');
});

test('the landing page examples respond to a tap', async ({ page }) => {
  await page.goto('./');
  const streaming = page.getByRole('checkbox', { name: /Streaming/ });
  await page.getByText('Streaming').click();
  await expect(streaming).toBeChecked();
  await expect(page.getByText('Tudo pago!')).toBeVisible();
  await page.getByText('Streaming').click();
  await expect(streaming).not.toBeChecked();
  await expect(page.getByText('Falta pagar R$ 39,90')).toBeVisible();

  await page.getByRole('slider', { name: 'Lazer' }).fill('25000');
  await expect(page.getByText('passou R$ 50,00')).toBeVisible();

  await page.getByRole('button', { name: /Guardar .*Viagem/ }).click();
  await expect(page.getByText('73%')).toBeVisible();

  await page.getByRole('button', { name: /cofrinho/ }).click();
  await expect(page.getByText('R$ 1.530,00')).toBeVisible();

  const months = page.locator('section', { hasText: 'Os próximos meses à vista' });
  await months.getByRole('button').last().click();
  await expect(months.getByText('R$ 1.200,00')).toBeVisible();
});

for (const path of [
  './',
  './privacidade',
  './termos',
  './excluir-conta',
  './entrar',
  './criar-conta',
  './nada',
]) {
  for (const scheme of ['light', 'dark']) {
    test(`no serious accessibility issues on ${path} (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript((t) => localStorage.setItem('myfinance.theme', t), scheme);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    });
  }
}
