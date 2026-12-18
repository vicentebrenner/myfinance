import { expect, test } from '@playwright/test';
import { startDemo } from './helpers';

test('try without an account opens a filled demo and leaves to a fresh sign up', async ({
  page,
}) => {
  await startDemo(page);
  await expect(page.getByRole('region', { name: 'Vence em 7 dias' })).toBeVisible();
  // As boas-vindas aparecem uma vez só.
  await page.reload();
  await expect(page.getByText('Sobra prevista')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('link', { name: 'Lançamentos' }).first().click();
  await expect(page.getByText('Supermercado').first()).toBeVisible();

  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL(/\/criar-conta$/);
  await expect(page.getByLabel('E-mail')).toHaveValue('');

  // Quem nunca entrou neste aparelho cai na página inicial, não em Entrar.
  await page.goto('./inicio');
  await expect(page).toHaveURL(/\/myfinance\/?$/);
});
