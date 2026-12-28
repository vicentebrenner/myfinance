import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { greeting, newEmail, PASSWORD, signUpConfirmed } from './helpers';
import { latestLinkFor, latestMessageFor } from '../mails';

// Palavras que só existem em português: se aparecer uma, faltou traduzir.
const PORTUGUESE =
  /[ãõç]|\b(de|da|em|para|com|seu|sua|mês|meses|não|você|nenhum|nenhuma|sobra|gasto|gastos|fixos|receitas|caixinhas?|orçamento|lançamentos?|salvar|apagar|fechar|criar|entrar|sair|mercado|dia|vence)\b/i;

async function expectEnglish(page: Page) {
  const text = await page.evaluate(() => {
    const labels = [...document.querySelectorAll('[aria-label], [placeholder], [alt]')].flatMap(
      (e) => ['aria-label', 'placeholder', 'alt'].map((a) => e.getAttribute(a) ?? ''),
    );
    return [document.body.innerText, ...labels].join('\n').replaceAll(/Português|\S+@\S+/g, '');
  });
  const found = text.split('\n').filter((line) => PORTUGUESE.test(line));
  expect(found, page.url()).toEqual([]);
}

test.describe('browser in English', () => {
  test.use({ locale: 'en-US' });

  test('public pages are in English and the choice of language stays', async ({ page }) => {
    for (const path of [
      '',
      'entrar',
      'criar-conta',
      'privacidade',
      'termos',
      'excluir-conta',
      'x',
    ]) {
      await page.goto(`./${path}`);
      await expect(page.locator('h1, main').first()).toBeVisible();
      await expectEnglish(page);
    }
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-US');
    await page.goto('./privacidade');
    await page.getByRole('button', { name: 'Português' }).click();
    await expect(page.getByRole('heading', { name: 'Política de Privacidade' })).toBeVisible();
    await page.goto('./');
    await expect(page.getByRole('link', { name: 'Testar sem conta' })).toBeVisible();
  });

  test('the demo is in English on every screen', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('link', { name: 'Try without an account' }).click();
    await expect(page).toHaveURL(/\/inicio$/, { timeout: 15_000 });
    await expectEnglish(page);
    await page.getByRole('button', { name: 'Start' }).click();
    for (const path of [
      'inicio',
      'lancamentos',
      'caixinhas',
      'planejamento',
      'configuracoes',
      'configuracoes/categorias',
      'fixos',
      'receitas',
      'orcamento',
      'historico',
      'proximos-meses',
      'assinaturas',
      'cartoes',
      'fechamento',
    ]) {
      await page.goto(`./${path}`);
      await page.waitForLoadState('networkidle');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`/${path}$`));
      await expectEnglish(page);
    }
    await page.goto('./caixinhas');
    await page.getByRole('link', { name: /Emergency fund/ }).click();
    await expect(page.getByRole('heading', { name: 'Movements' })).toBeVisible();
    await expectEnglish(page);

    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Amount').fill('1,234.50');
    await dialog.getByText('Groceries').click();
    await expectEnglish(page);
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Transaction saved.')).toBeVisible();
    await page.goto('./lancamentos');
    await expect(page.getByText('−R$1,234.50')).toBeVisible();

    // Teclado de celular brasileiro: só tem vírgula.
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    await dialog.getByLabel('Amount').fill('59,99');
    await dialog.getByText('Subscriptions').click();
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('−R$59.99')).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });

  test('sign up in English: e-mail, categories and first steps', async ({ page }) => {
    const email = newEmail();
    await page.goto('./criar-conta');
    await page.getByLabel('Name').fill('Ana');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('checkbox').check();
    await page.getByRole('main').getByRole('button', { name: 'Sign up' }).click();
    await expect(page.getByText(`We sent a link to ${email}`)).toBeVisible();

    const link = await latestLinkFor(email);
    const message = await latestMessageFor(email);
    expect(message.subject).toBe('Confirm your email · MyFinance');
    expect(message.text).toContain('Just one step left');

    await page.goto(link);
    for (const step of [1, 2, 3]) {
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', `${step}`);
      await expectEnglish(page);
      if (step === 2) {
        await page.getByRole('button', { name: 'Rent' }).click();
        await page.getByLabel('Rent per month').fill('1,500.00');
      }
      await page.getByRole('button', { name: step === 2 ? 'Continue' : 'Skip' }).click();
    }
    await expect(page.getByRole('heading', { name: 'All set!' })).toBeVisible();
    await expectEnglish(page);
    await page.getByRole('link', { name: 'Go to Home' }).click();
    await expect(greeting(page)).toBeVisible();
    await page.goto('./fixos');
    await expect(page.getByRole('button', { name: /^Rent/ })).toBeVisible();
  });
});

test('the account language wins in any browser and reaches the e-mails', async ({
  page,
  browser,
}) => {
  const email = await signUpConfirmed(page);
  expect((await latestMessageFor(email)).subject).toBe('Confirme seu e-mail · MyFinance');
  await page.goto('./configuracoes');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.goto('./configuracoes/categorias');
  await expect(page.getByText('Groceries', { exact: true })).toBeVisible();

  // Outro navegador, em português: depois do login vira inglês.
  const context = await browser.newContext({ locale: 'pt-BR' });
  const other = await context.newPage();
  await other.goto(new URL('entrar', page.url().replace(/configuracoes.*/, '')).href);
  await other.getByLabel('E-mail').fill(email);
  await other.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await other.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(other.getByRole('heading', { name: /^Good .*, Ana$/ })).toBeVisible();

  await other.goto(new URL('recuperar-senha', page.url().replace(/configuracoes.*/, '')).href);
  await other.getByRole('dialog').getByLabel('Email').fill(email);
  await other.getByRole('button', { name: 'Send link' }).click();
  await expect(other.getByRole('dialog', { name: 'Email sent' })).toBeVisible();
  await expect
    .poll(async () => (await latestMessageFor(email)).subject)
    .toBe('Create a new password · MyFinance');
  await context.close();
});
