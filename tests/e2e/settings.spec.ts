import { expect, test } from '@playwright/test';
import { PASSWORD, signIn, signUpConfirmed } from './helpers';

test('changing the name shows on the home', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./mais');
  await page.getByLabel('Nome').fill('Beatriz');
  await page.getByRole('button', { name: 'Salvar nome' }).click();
  await expect(page.getByText('Nome salvo.')).toBeVisible();
  await page.goto('./inicio');
  await expect(page.getByRole('heading', { name: 'Olá, Beatriz' })).toBeVisible();
});

test('the theme follows the account to another browser', async ({ page, browser }) => {
  const email = await signUpConfirmed(page);
  await page.goto('./mais');
  await page.getByRole('button', { name: 'Escuro' }).click();
  await expect(page.getByText('Tema salvo.')).toBeVisible();

  const other = await browser.newContext({ colorScheme: 'light' });
  const page2 = await other.newPage();
  await signIn(page2, email);
  await expect(page2.getByRole('heading', { name: /^Olá/ })).toBeVisible();
  await expect(page2.locator('html')).toHaveClass(/dark/);
  await other.close();
});

test('signing out of all devices ends the other session', async ({ page, browser }) => {
  const email = await signUpConfirmed(page);
  const other = await browser.newContext();
  const page2 = await other.newPage();
  await signIn(page2, email);
  await expect(page2.getByRole('heading', { name: /^Olá/ })).toBeVisible();

  await page.goto('./mais');
  await page.getByRole('button', { name: 'Sair de todos os dispositivos' }).click();
  await expect(page).toHaveURL(/\/myfinance\/$/);

  await page2.reload();
  await expect(page2).toHaveURL(/\/myfinance\/entrar$/);
  await other.close();
});

test('deleting the account needs EXCLUIR and removes the login', async ({ page }) => {
  const email = await signUpConfirmed(page);
  await page.goto('./mais');
  await page.getByRole('button', { name: 'Excluir conta' }).click();
  const dialog = page.getByRole('dialog', { name: 'Excluir conta' });
  const confirm = dialog.getByRole('button', { name: 'Excluir definitivamente' });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel('Digite EXCLUIR para confirmar').fill('EXCLUIR');
  await confirm.click();
  await expect(page).toHaveURL(/\/myfinance\/$/);

  await signIn(page, email, PASSWORD);
  await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible();
});
