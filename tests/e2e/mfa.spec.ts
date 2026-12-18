import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { totp } from '../totp';
import { greeting, PASSWORD, signIn, signOut, signUpConfirmed } from './helpers';
import { countMessagesFor, latestLinkFor } from './mailpit';

const section = (page: Page) => page.locator('section', { hasText: 'Verificação em duas etapas' });

async function turnOn(page: Page): Promise<string> {
  await page.goto('./configuracoes');
  await page.getByRole('button', { name: 'Configurar' }).click();
  await expect(page.getByAltText('QR code para o app autenticador')).toBeVisible();
  const secret = (await section(page).locator('code').textContent())!.trim();
  await page.getByLabel('Código de 6 números').fill(totp(secret));
  await page.getByRole('button', { name: 'Ligar verificação' }).click();
  await expect(page.getByText('Ligada.')).toBeVisible();
  return secret;
}

async function typeCode(page: Page, secret: string) {
  await page.getByLabel('Código de 6 números').fill(totp(secret));
  await page.getByRole('button', { name: 'Confirmar' }).click();
}

test('turn on, sign in with the code, then turn off', async ({ page }) => {
  const email = await signUpConfirmed(page);

  // Abandonar no meio e começar de novo funciona.
  await page.goto('./configuracoes');
  await page.getByRole('button', { name: 'Configurar' }).click();
  await expect(page.getByAltText('QR code para o app autenticador')).toBeVisible();
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
  const secret = await turnOn(page);

  await signOut(page);
  await signIn(page, email);
  const challenge = page.getByRole('heading', { name: 'Verificação em duas etapas' });
  await expect(challenge).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('./lancamentos');
  await expect(challenge).toBeVisible();

  await page.getByLabel('Código de 6 números').fill('12');
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByText('Digite os 6 números do código.')).toBeVisible();
  const wrong = totp(secret) === '000000' ? '000001' : '000000';
  await page.getByLabel('Código de 6 números').fill(wrong);
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByText(/Código incorreto/)).toBeVisible();

  await typeCode(page, secret);
  await expect(page.getByRole('heading', { name: 'Lançamentos' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Lançamentos' })).toBeVisible();

  await page.goto('./configuracoes');
  await page.getByRole('button', { name: 'Desligar' }).click();
  await page.getByRole('button', { name: 'Desligar verificação' }).click();
  await expect(page.getByRole('button', { name: 'Configurar' })).toBeVisible();
  await signOut(page);
  await signIn(page, email);
  await expect(greeting(page)).toBeVisible();
});

test('turning it on does not leave another device inside', async ({ page, browser }) => {
  const email = await signUpConfirmed(page);
  const other = await browser.newContext();
  const page2 = await other.newPage();
  await signIn(page2, email);
  await expect(greeting(page2)).toBeVisible();

  await turnOn(page);
  await page2.reload();
  await expect(
    page2.getByRole('heading', { name: /^(Entrar|Verificação em duas etapas)$/ }),
  ).toBeVisible();
  await other.close();
});

test('the reset link also asks for the code', async ({ page }) => {
  const email = await signUpConfirmed(page);
  const secret = await turnOn(page);
  await signOut(page);

  const before = await countMessagesFor(email);
  await page.goto('./recuperar-senha');
  await page.getByRole('dialog').getByLabel('E-mail').fill(email);
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Enviar/ })
    .click();
  await expect(page.getByRole('dialog', { name: 'E-mail enviado' })).toBeVisible();
  await page.goto(await latestLinkFor(email, before));
  await expect(page.getByRole('heading', { name: 'Verificação em duas etapas' })).toBeVisible();
  await typeCode(page, secret);
  await page.getByLabel('Nova senha', { exact: true }).fill(`${PASSWORD}9`);
  await page.getByLabel('Confirmar senha').fill(`${PASSWORD}9`);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('link', { name: 'Voltar para o MyFinance' }).click();
  await expect(greeting(page)).toBeVisible();
});
