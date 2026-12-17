import { expect, type Page } from '@playwright/test';
import { latestLinkFor } from './mailpit';

export const PASSWORD = 'senha1234';

export function newEmail() {
  return `ana-${crypto.randomUUID().slice(0, 8)}@exemplo.com`;
}

export async function signUp(page: Page, email: string) {
  await page.goto('./criar-conta');
  await page.getByLabel('Nome').fill('Ana');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirmar senha').fill(PASSWORD);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByText(`Enviamos um link para ${email}`)).toBeVisible();
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('./entrar');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

export async function signOut(page: Page) {
  await page.goto('./mais');
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page).toHaveURL(/\/myfinance\/$/);
}

/** Cria a conta, confirma pelo e-mail e deixa a página no Início. */
export async function signUpConfirmed(page: Page, email = newEmail()) {
  await signUp(page, email);
  await page.goto(await latestLinkFor(email));
  await expect(page.getByRole('heading', { name: /^Olá/ })).toBeVisible();
  return email;
}
