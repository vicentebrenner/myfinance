import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { signIn, signOut, signUpConfirmed } from './helpers';

test('first access creates income, fixed expenses and the grocery budget', async ({ page }) => {
  const email = await signUpConfirmed(page, undefined, { skipOnboarding: false });
  await page.getByLabel('Renda mensal').fill('5.000');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText('Passo 2 de 3')).toBeVisible();
  await page.getByLabel('Internet').fill('99,90');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByText('Passo 3 de 3')).toBeVisible();
  await page.getByLabel('Orçamento do mercado').fill('600');
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
  await page.getByRole('button', { name: 'Continuar' }).click();

  await expect(page.getByRole('heading', { name: /^Olá/ })).toBeVisible();
  await expect(page.getByText('Entra R$ 5.000,00 · Sai R$ 99,90')).toBeVisible();
  await page.goto('./fixos');
  await expect(page.getByRole('listitem').filter({ hasText: 'Internet' }).first()).toContainText(
    'R$ 99,90',
  );
  await page.goto('./orcamento');
  await expect(page.getByRole('listitem').filter({ hasText: 'Mercado' })).toContainText(
    'R$ 0,00 de R$ 600,00',
  );

  await signOut(page);
  await signIn(page, email);
  await expect(page.getByRole('heading', { name: /^Olá/ })).toBeVisible();
  await expect(page.getByText('Passo 1 de 3')).toBeHidden();
});

test('skipping every step goes to the home page and does not come back', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./inicio');
  await expect(page.getByRole('heading', { name: /^Olá/ })).toBeVisible();
  await expect(page.getByText('Passo 1 de 3')).toBeHidden();
});

test('an older account with data sees the first access once and keeps its data', async ({
  page,
}) => {
  // Conta de antes do primeiro acesso: já tem lançamento e onboarding_done ainda é falso.
  const email = await signUpConfirmed(page, undefined, { skipOnboarding: false });
  await page.goto('./lancamentos');
  await page.getByRole('button', { name: 'Lançar' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Novo lançamento' });
  await dialog.getByLabel('Valor').fill('42,00');
  await dialog.getByText('Mercado', { exact: true }).click();
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('./inicio');
  await expect(page.getByText('Passo 1 de 3')).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Pular' }).click();
  await expect(page.getByText('Entra R$ 0,00 · Sai R$ 42,00')).toBeVisible();

  await signOut(page);
  await signIn(page, email);
  await expect(page.getByRole('heading', { name: /^Olá/ })).toBeVisible();
  await expect(page.getByText('Passo 1 de 3')).toBeHidden();
});
