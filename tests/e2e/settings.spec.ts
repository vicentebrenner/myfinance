import { expect, test } from '@playwright/test';
import { greeting, PASSWORD, newEmail, signIn, signOut, signUpConfirmed } from './helpers';
import { countMessagesFor, latestLinkFor, latestMessageFor } from './mailpit';

test('changing the name shows on the home', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./configuracoes');
  await page.getByLabel('Nome').fill('Beatriz');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Salvo.')).toBeVisible();
  await page.goto('./inicio');
  await expect(greeting(page, 'Beatriz')).toBeVisible();
});

test('a section link hides the whole page title behind the top bar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the section links only show on desktop');
  await signUpConfirmed(page);
  await page.goto('./configuracoes');
  const sections = page.getByRole('navigation', { name: 'Seções' });
  await sections.getByRole('link', { name: 'Perfil e segurança' }).click();
  const bar = (await page.getByRole('banner').first().boundingBox())!;
  const title = page.getByRole('heading', { name: 'Configurações', level: 1 });
  await expect
    .poll(async () => {
      const box = (await title.boundingBox())!;
      return box.y + box.height;
    })
    .toBeLessThanOrEqual(bar.y + bar.height);
});

test('the theme follows the account to another browser', async ({ page, browser }) => {
  const email = await signUpConfirmed(page);
  await page.goto('./configuracoes');
  await page.getByRole('button', { name: 'Escuro' }).click();
  await page.waitForLoadState('networkidle');

  const other = await browser.newContext();
  const page2 = await other.newPage();
  await signIn(page2, email);
  await expect(greeting(page2)).toBeVisible();
  await expect(page2.locator('html')).toHaveClass(/dark/);
  await other.close();
});

test('signing out of all devices ends the other session', async ({ page, browser }) => {
  const email = await signUpConfirmed(page);
  const other = await browser.newContext();
  const page2 = await other.newPage();
  await signIn(page2, email);
  await expect(greeting(page2)).toBeVisible();

  await page.goto('./configuracoes');
  await page.getByRole('button', { name: 'Sair de todos' }).click();
  await expect(page).toHaveURL(/\/myfinance\/$/);

  await page2.reload();
  await expect(page2).toHaveURL(/\/myfinance\/entrar$/);
  await other.close();
});

test('deleting the account asks for the password and removes the login', async ({ page }) => {
  const email = await signUpConfirmed(page);
  await page.goto('./configuracoes');
  await page.getByRole('button', { name: 'Excluir conta' }).click();
  const dialog = page.getByRole('dialog', { name: 'Excluir conta' });
  const confirm = dialog.getByRole('button', { name: 'Excluir para sempre' });
  await dialog.getByLabel('Sua senha').fill('errada123');
  await confirm.click();
  await expect(dialog.getByText(/senha.*incorreta/i).first()).toBeVisible();
  await dialog.getByLabel('Sua senha').fill(PASSWORD);
  await confirm.click();
  await expect(page).toHaveURL(/\/myfinance\/$/);

  await signIn(page, email, PASSWORD);
  await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible();
});

test('the public deletion page leads to the dialog after signing in', async ({ page }) => {
  const email = await signUpConfirmed(page);
  await signOut(page);
  await page.goto('./excluir-conta');
  await page.getByRole('link', { name: 'Excluir minha conta' }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('main').getByRole('button', { name: 'Entrar', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Excluir conta' });
  await dialog.getByLabel('Sua senha').fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Excluir para sempre' }).click();
  await expect(page).toHaveURL(/\/myfinance\/$/);
});

test('changing the password asks for the current one and the new one works', async ({ page }) => {
  const email = await signUpConfirmed(page);
  await page.goto('./configuracoes');
  await page.getByRole('button', { name: 'Trocar senha' }).click();
  const dialog = page.getByRole('dialog', { name: 'Trocar senha' });
  await dialog.getByLabel('Senha atual').fill('errada123');
  await dialog.getByLabel('Nova senha').fill('nova12345');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog.getByText(/senha atual.*incorreta/i).first()).toBeVisible();
  await dialog.getByLabel('Senha atual').fill(PASSWORD);
  await dialog.getByLabel('Nova senha').fill('nova12345');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(/^Senha salva/)).toBeVisible();
  await expect
    .poll(async () => (await latestMessageFor(email)).Subject)
    .toBe('Sua senha do MyFinance foi trocada');
  await signOut(page);
  await signIn(page, email, 'nova12345');
  await expect(greeting(page)).toBeVisible();
});

test('the email only changes after both links', async ({ page }) => {
  const email = await signUpConfirmed(page);
  const next = newEmail();
  const before = await countMessagesFor(email);
  await page.goto('./configuracoes');
  await page.getByLabel('E-mail').fill(next);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(/confirme pelos links que enviamos/)).toBeVisible();
  await page.goto(await latestLinkFor(email, before));
  await expect(page.getByRole('heading', { name: 'Falta um link' })).toBeVisible();
  await page.goto(await latestLinkFor(next));
  await signOut(page);
  await signIn(page, next);
  await expect(greeting(page)).toBeVisible();
});

test('the currency changes the symbol and stays', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./configuracoes');
  const reloaded = page.waitForEvent('load');
  await page.getByLabel('Moeda').selectOption('EUR');
  await reloaded;
  await page.goto('./inicio');
  await expect(page.getByText(/€/).first()).toBeVisible();
});
