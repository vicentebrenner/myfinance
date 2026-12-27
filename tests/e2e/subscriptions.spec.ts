import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { greeting, signIn, signUpConfirmed, startDemo } from './helpers';

/** Dia 5 de `back` meses atrás; no começo do mês, conta a partir do mês passado. */
function day5(back: number, day = 5) {
  const now = new Date();
  const base = now.getDate() > 9 ? 0 : 1;
  const d = new Date(now.getFullYear(), now.getMonth() - back - base, day);
  return [d.getDate(), d.getMonth() + 1, d.getFullYear()]
    .map((n) => String(n).padStart(2, '0'))
    .join('/');
}

async function importCsv(page: Page, lines: string[]) {
  const dialog = page.getByRole('dialog', { name: 'Importar planilha' });
  await dialog.getByLabel('Arquivo da planilha').setInputFiles({
    name: 'fatura.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(['Data;Descrição;Categoria;Valor', ...lines].join('\n')),
  });
  return dialog;
}

test('finds subscriptions in the bill and turns one into a fixed expense', async ({
  page,
  browser,
}) => {
  const email = await signUpConfirmed(page);
  await page.goto('./assinaturas');
  await expect(page.getByText('Nenhuma assinatura encontrada.')).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Importar' }).click();
  const dialog = await importCsv(page, [
    ...[2, 1, 0].map((m) => `${day5(m)};PAG*SPOTIFY BR;Lazer;-21,90`),
    `${day5(2)};NETFLIX.COM;Lazer;-39,90`,
    `${day5(1)};NETFLIX.COM;Lazer;-39,90`,
    `${day5(0)};NETFLIX.COM;Lazer;-44,90`,
    `${day5(12)};Antivírus;Assinaturas;-108,00`,
    `${day5(0)};Antivírus;Assinaturas;-120,00`,
    `${day5(0, 7)};Mercado Central;Mercado;-150,00`,
    `${day5(0, 7)};Mercado Central;Mercado;-150,00`,
  ]);
  await dialog.getByRole('button', { name: 'Importar', exact: true }).click();
  await dialog.getByRole('link', { name: 'Ver assinaturas' }).click();
  await expect(dialog).toBeHidden();

  const list = page.getByRole('list', { name: 'Todo mês' });
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByText('R$ 76,80', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Uma vez por ano' }).getByText('Antivírus'),
  ).toBeVisible();
  await expect(page.getByText('Netflix ficou mais caro')).toBeVisible();
  await expect(page.getByText('Mercado Central pode ter cobrado duas vezes')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole('button', { name: 'Está certo: Mercado Central' }).click();
  await expect(page.getByText('Mercado Central pode ter cobrado duas vezes')).toBeHidden();
  await page.getByRole('button', { name: 'Não é assinatura: Spotify' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(2);

  await page.getByRole('button', { name: 'Virar gasto fixo: Netflix' }).click();
  const form = page.getByRole('dialog', { name: 'Novo gasto fixo' });
  await expect(form.getByLabel('Nome')).toHaveValue('Netflix');
  await expect(form.getByLabel('Valor')).toHaveValue('44,90');
  await expect(form.getByRole('radio', { name: 'Lazer' })).toBeChecked();
  await expect(form.getByLabel('Dia de vencimento (opcional)')).toHaveValue('5');
  await form.getByRole('button', { name: 'Salvar' }).click();
  await expect(form).toBeHidden();
  await expect(list.getByText('Já está nos fixos')).toHaveCount(1);

  // O que saiu da lista vale também em outro aparelho.
  await page.getByRole('button', { name: 'Não é assinatura: Antivírus' }).click();
  await expect(page.getByText('Antivírus saiu da lista.')).toBeVisible();
  const other = await (await browser.newContext()).newPage();
  await signIn(other, email);
  await expect(greeting(other)).toBeVisible();
  await other.goto('./assinaturas');
  await expect(other.getByRole('list', { name: 'Todo mês' }).getByRole('listitem')).toHaveCount(2);
  await expect(other.getByText('Antivírus')).toHaveCount(0);
  await other.context().close();

  // A próxima fatura não conta a Netflix de novo.
  await page.goto('./lancamentos');
  await page.getByRole('button', { name: 'Importar' }).click();
  const next = await importCsv(page, [
    `${day5(-1)};NETFLIX.COM;Lazer;-44,90`,
    `${day5(-1)};PAG*SPOTIFY BR;Lazer;-21,90`,
  ]);
  await expect(next.getByText('Lançamentos prontos para entrar: 1')).toBeVisible();
  await expect(next.getByText(/já está nos fixos/)).toBeVisible();
});

test('a purchase keeps its warranty', async ({ page }) => {
  await signUpConfirmed(page);
  await page.getByRole('button', { name: 'Lançar' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Novo lançamento' });
  await dialog.getByLabel('Valor').fill('350');
  await dialog.getByText('Lazer', { exact: true }).click();
  await dialog.getByLabel('Descrição (opcional)').fill('Fone');
  await dialog.getByRole('button', { name: 'Adicionar garantia' }).click();
  await dialog.getByRole('button', { name: '1 ano' }).click();
  await dialog.getByText('Avisamos 30 dias antes de acabar.').scrollIntoViewIfNeeded();
  expect((await new AxeBuilder({ page }).include('dialog').analyze()).violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('./lancamentos');
  const row = page.getByRole('button', { name: /Fone/ });
  await expect(row).toContainText('garantia até');
  // Acabando hoje: o sino avisa.
  await row.click();
  const edit = page.getByRole('dialog', { name: 'Editar lançamento' });
  await edit.getByRole('button', { name: /Garantia até/ }).click();
  await edit.getByRole('button', { name: 'Limpar' }).click();
  await edit.getByRole('button', { name: /Garantia até/ }).click();
  await edit
    .getByRole('group', { name: /Garantia até/ })
    .getByRole('button', { name: 'Hoje' })
    .click();
  await edit.getByRole('button', { name: 'Salvar' }).click();
  await expect(edit).toBeHidden();
  await page.getByRole('button', { name: /^Notificações/ }).click();
  await expect(page.getByText('A garantia de Fone está acabando')).toBeVisible();
});

test('the demo shows only real subscriptions', async ({ page }) => {
  await startDemo(page);
  await page.goto('./assinaturas');
  const list = page.getByRole('list', { name: 'Todo mês' });
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(list.getByText('Spotify')).toBeVisible();
  await expect(list.getByText('iCloud')).toBeVisible();
});
