import { expect, test } from '@playwright/test';
import {
  greeting,
  newEmail,
  PASSWORD,
  signIn,
  signOut,
  signUp,
  signUpConfirmed,
  skipOnboardingSteps,
} from './helpers';
import { countMessagesFor, latestLinkFor } from './mailpit';

test('sign-up, confirm by e-mail, first access and land on the home', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await page.goto(await latestLinkFor(email));
  await expect(page).toHaveURL(/\/myfinance\/primeiro-acesso$/);
  await skipOnboardingSteps(page);
  await expect(greeting(page)).toBeVisible();
  await expect(page).toHaveURL(/\/myfinance\/inicio$/);
});

test('sign-in before confirming asks to confirm and can resend', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await signIn(page, email);
  await expect(page.getByText('Confirme seu e-mail para entrar.')).toBeVisible();
  await expect(page.getByLabel('E-mail')).toHaveValue(email);
  await expect(page.getByLabel('Senha', { exact: true })).toHaveValue('');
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
  await skipOnboardingSteps(page);
  await signOut(page);
  await page.goto(link);
  await expect(page.getByText('Este link expirou ou já foi usado.')).toBeVisible();
});

test('a confirmation link opened in another browser confirms and asks to sign in', async ({
  page,
  browser,
}) => {
  const email = newEmail();
  await signUp(page, email);
  const other = await browser.newContext({ locale: 'pt-BR' });
  const otherPage = await other.newPage();
  await otherPage.goto(await latestLinkFor(email));
  await expect(otherPage.getByRole('heading', { name: 'E-mail confirmado' })).toBeVisible();
  await other.close();
  await signIn(page, email);
  await expect(page).toHaveURL(/\/myfinance\/primeiro-acesso$/);
});

test('password recovery sets a new password', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await page.goto(await latestLinkFor(email));
  await skipOnboardingSteps(page);
  await signOut(page);

  const before = await countMessagesFor(email);
  await page.goto('./recuperar-senha');
  const forgot = page.getByRole('dialog');
  await forgot.getByLabel('E-mail').fill(email);
  await forgot.getByRole('button', { name: 'Enviar link' }).click();
  await expect(page.getByRole('dialog', { name: 'E-mail enviado' })).toBeVisible();
  await page.goto(await latestLinkFor(email, before));
  await page.getByLabel('Nova senha', { exact: true }).fill('nova12345');
  await page.getByLabel('Confirmar senha').fill('nova12345');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Sua senha foi salva com sucesso')).toBeVisible();
  await page.getByRole('link', { name: 'Voltar para o MyFinance' }).click();
  await expect(greeting(page)).toBeVisible();
  await signOut(page);

  await signIn(page, email);
  await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible();
  await signIn(page, email, 'nova12345');
  await expect(greeting(page)).toBeVisible();
});

test('a protected page without session goes to sign-in and back after it', async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await page.goto(await latestLinkFor(email));
  await skipOnboardingSteps(page);
  await signOut(page);

  await page.goto('./configuracoes');
  await expect(page).toHaveURL(/\/myfinance\/entrar$/);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/\/myfinance\/configuracoes$/);
});

test('a signed-in person opens the site straight into the app', async ({ page }) => {
  await signUpConfirmed(page);
  // Resposta lenta: era nesse intervalo que a página de apresentação piscava.
  await page.route('**/auth/v1/user', async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('a[href$="/criar-conta"]')) sessionStorage.setItem('flashed', '1');
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('./');
  await expect(greeting(page)).toBeVisible();
  await expect(page).toHaveURL(/\/inicio$/);
  expect(await page.evaluate(() => sessionStorage.getItem('flashed'))).toBeNull();
});
