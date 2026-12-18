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
  await page.getByRole('checkbox').check();
  await page.getByRole('main').getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByText(`Enviamos um link para ${email}`)).toBeVisible();
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('./entrar');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}

export async function signOut(page: Page) {
  await page.goto('./configuracoes');
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page).toHaveURL(/\/myfinance\/$/);
}

/** Cria a conta e confirma pelo e-mail. Por padrão pula o primeiro acesso e deixa a página no Início. */
export async function signUpConfirmed(
  page: Page,
  email = newEmail(),
  { skipOnboarding = true } = {},
) {
  await signUp(page, email);
  await page.goto(await latestLinkFor(email));
  await expect(firstStep(page)).toBeVisible();
  if (skipOnboarding) await skipOnboardingSteps(page);
  return email;
}

export function firstStep(page: Page) {
  return page.getByRole('heading', { name: 'Quanto você recebe por mês?' });
}

/** O Início cumprimenta pelo nome, conforme a hora. */
export function greeting(page: Page, name = 'Ana') {
  return page.getByRole('heading', { level: 1, name: new RegExp(`, ${name}$`) });
}

/** Pula os 3 passos do primeiro acesso e espera o Início. */
export async function skipOnboardingSteps(page: Page) {
  await expect(firstStep(page)).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Pular' }).click();
  await page.getByRole('link', { name: 'Ir para o Início' }).click();
  await expect(greeting(page)).toBeVisible();
}

/** Entra pela demonstração ("Testar sem conta") e espera o Início com os dados fictícios. */
export async function startDemo(page: Page) {
  await page.goto('./');
  await page.getByRole('link', { name: 'Testar sem conta' }).click();
  await expect(page).toHaveURL(/\/inicio$/, { timeout: 15_000 });
  await page.getByRole('dialog').getByRole('button', { name: 'Começar' }).click();
  await expect(page.getByText('Sobra prevista')).toBeVisible();
}
