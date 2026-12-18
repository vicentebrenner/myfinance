import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { firstStep, greeting, signIn, signOut, signUpConfirmed } from './helpers';

test('first access creates income, fixed expenses and spending limits', async ({ page }) => {
  const email = await signUpConfirmed(page, undefined, { skipOnboarding: false });
  await page.getByLabel('Renda mensal').fill('5.000');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Internet' }).click();
  await page.getByLabel('Internet por mês').fill('99,90');
  await page.getByRole('button', { name: 'Outra' }).click();
  await page.getByLabel('Nome', { exact: true }).fill('Seguro');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await page.getByLabel('Seguro por mês').fill('100,10');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Mercado' }).click();
  await page.getByLabel('Mercado por mês').fill('600');
  await page.getByRole('button', { name: 'Roupas' }).click();
  await page.getByLabel('Roupas por mês').fill('200');
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
  await page.getByRole('button', { name: 'Concluir' }).click();

  await expect(page.getByRole('heading', { name: 'Tudo pronto!' })).toBeVisible();
  await expect(page.getByText(/Devem sobrar/)).toContainText('R$ 4.000,00');
  await page.getByRole('link', { name: 'Ir para o Início' }).click();
  await expect(greeting(page)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Sobra prevista' })).toContainText('R$ 4.000,00');
  await page.goto('./fixos');
  await expect(page.getByRole('listitem').filter({ hasText: 'Internet' }).first()).toContainText(
    'R$ 99,90',
  );
  await page.goto('./orcamento');
  for (const [name, limit] of [
    ['Mercado', '600,00'],
    ['Roupas', '200,00'],
  ])
    await expect(page.getByRole('listitem').filter({ hasText: name! })).toContainText(
      `R$ 0,00 de R$ ${limit}`,
    );

  await signOut(page);
  await signIn(page, email);
  await expect(greeting(page)).toBeVisible();
  await expect(firstStep(page)).toBeHidden();
});

test('skipping every step goes to the home page and does not come back', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./inicio');
  await expect(greeting(page)).toBeVisible();
  await expect(firstStep(page)).toBeHidden();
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
  await expect(firstStep(page)).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Pular' }).click();
  await page.getByRole('link', { name: 'Ir para o Início' }).click();
  await expect(page.getByRole('region', { name: 'Sobra prevista' })).toContainText('R$ 42,00');

  await signOut(page);
  await signIn(page, email);
  await expect(greeting(page)).toBeVisible();
  await expect(firstStep(page)).toBeHidden();
});
