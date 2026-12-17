import { expect, test, type Page } from '@playwright/test';
import { countMessagesFor, latestLinkFor } from './mailpit';

const PASSWORD = 'senha1234';

function newEmail() {
  return `ana-${crypto.randomUUID().slice(0, 8)}@exemplo.com`;
}

async function signUp(page: Page, email: string) {
  await page.goto('./criar-conta');
  await page.getByLabel('Nome').fill('Ana');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirmar senha').fill(PASSWORD);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByText(`Enviamos um link para ${email}`)).toBeVisible();
}

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('./entrar');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

async function signOut(page: Page) {
  await page.goto('./mais');
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/myfinance\/$/);
}

test('sign-up, confirm by e-mail and land on the home', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await page.goto(await latestLinkFor(email));
  await expect(page.getByRole('heading', { name: 'Olá, Ana' })).toBeVisible();
  await expect(page).toHaveURL(/\/myfinance\/inicio$/);
});

test('sign-in before confirming asks to confirm and can resend', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await signIn(page, email);
  await expect(page.getByText('Confirme seu e-mail para entrar.')).toBeVisible();
  await expect(page.getByLabel('E-mail')).toHaveValue(email);
  await expect(page.getByLabel('Senha')).toHaveValue('');
  // O Supabase recusa um segundo e-mail para a mesma conta em menos de 1 s (max_frequency).
  await page.waitForTimeout(1100);
  await page.getByRole('button', { name: 'Reenviar e-mail' }).click();
  await expect(page.getByText(`Enviamos um novo link para ${email}.`)).toBeVisible();
});

test('a confirmation link used twice shows the expired message', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  const link = await latestLinkFor(email);
  await page.goto(link);
  await expect(page.getByRole('heading', { name: 'Olá, Ana' })).toBeVisible();
  await signOut(page);
  await page.goto(link);
  await expect(page.getByText('Este link expirou ou já foi usado.')).toBeVisible();
});

test('password recovery sets a new password', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await page.goto(await latestLinkFor(email));
  await expect(page.getByRole('heading', { name: 'Olá, Ana' })).toBeVisible();
  await signOut(page);

  const before = await countMessagesFor(email);
  await page.goto('./recuperar-senha');
  await page.getByLabel('E-mail').fill(email);
  await page.getByRole('button', { name: 'Enviar link' }).click();
  await expect(page.getByText('Se existir uma conta com esse e-mail')).toBeVisible();
  await page.goto(await latestLinkFor(email, before));
  await page.getByLabel('Nova senha', { exact: true }).fill('nova12345');
  await page.getByLabel('Confirmar nova senha').fill('nova12345');
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page.getByRole('heading', { name: 'Olá, Ana' })).toBeVisible();
  await signOut(page);

  await signIn(page, email);
  await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible();
  await signIn(page, email, 'nova12345');
  await expect(page.getByRole('heading', { name: 'Olá, Ana' })).toBeVisible();
});

test('a protected page without session goes to sign-in and back after it', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await page.goto(await latestLinkFor(email));
  await expect(page.getByRole('heading', { name: 'Olá, Ana' })).toBeVisible();
  await signOut(page);

  await page.goto('./mais');
  await expect(page).toHaveURL(/\/myfinance\/entrar$/);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/myfinance\/mais$/);
});
