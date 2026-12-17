import { expect, test } from '@playwright/test';
import { startDemo } from './helpers';

test('try without an account opens a filled demo and leaves to a fresh sign up', async ({
  page,
}) => {
  await startDemo(page);
  const banner = page.getByRole('region', { name: 'Demonstração' });
  await expect(banner).toContainText('Os dados são fictícios e serão apagados em 24 horas.');
  await expect(page.getByText('Vence nos próximos 7 dias')).toBeVisible();

  await page.getByRole('link', { name: 'Lançamentos' }).first().click();
  await expect(page.getByText('Supermercado').first()).toBeVisible();

  await banner.getByRole('button', { name: 'Criar minha conta' }).click();
  await expect(page).toHaveURL(/\/criar-conta$/);
  await expect(page.getByLabel('E-mail')).toHaveValue('');

  await page.goto('./inicio');
  await expect(page).toHaveURL(/\/entrar$/);
});
