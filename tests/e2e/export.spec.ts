import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { unzipSync, strFromU8 } from 'fflate';
import { signUpConfirmed } from './helpers';

test('exports the month as csv and everything as zip', async ({ page }) => {
  await signUpConfirmed(page);
  await page.getByRole('button', { name: 'Lançar' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Novo lançamento' });
  await dialog.getByLabel('Valor').fill('1.234,56');
  await dialog.getByText('Mercado', { exact: true }).click();
  await dialog.getByLabel('Descrição (opcional)').fill('=1+1');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();

  await page.goto('./mais');
  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar lançamentos (CSV)' }).click();
  const csvFile = await csvDownload;
  expect(csvFile.suggestedFilename()).toMatch(
    /^myfinance-lancamentos-\d{4}-\d{2}-01-a-\d{4}-\d{2}-\d{2}\.csv$/,
  );
  const csv = await readFile((await csvFile.path())!, 'utf8');
  expect(csv.startsWith('\uFEFFdata;tipo;categoria;descricao;valor\r\n')).toBe(true);
  expect(csv).toContain(";Gasto;Mercado;'=1+1;1234,56\r\n");

  const zipDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar tudo (ZIP)' }).click();
  const zipFile = await zipDownload;
  expect(zipFile.suggestedFilename()).toMatch(/^myfinance-\d{4}-\d{2}-\d{2}\.zip$/);
  const files = unzipSync(new Uint8Array(await readFile((await zipFile.path())!)));
  expect(Object.keys(files).sort()).toEqual([
    'ajustes-do-fechamento.csv',
    'ajustes-do-mes.csv',
    'caixinhas.csv',
    'categorias.csv',
    'fechamentos.csv',
    'fixos-e-receitas.csv',
    'lancamentos.csv',
    'movimentacoes-das-caixinhas.csv',
    'orcamentos.csv',
    'pagamentos.csv',
    'valores-dos-fixos.csv',
  ]);
  expect(strFromU8(files['lancamentos.csv']!)).toContain("'=1+1");

  const jsonDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Backup completo (JSON)' }).click();
  const jsonFile = await jsonDownload;
  expect(jsonFile.suggestedFilename()).toMatch(/^myfinance-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const text = await readFile((await jsonFile.path())!, 'utf8');
  expect(text).not.toContain('user_id');
  const backup = JSON.parse(text);
  expect(backup).toMatchObject({ app: 'MyFinance', version: 1 });
  expect(Object.keys(backup.data).sort()).toEqual([
    'budgets',
    'categories',
    'closing_adjustments',
    'month_closings',
    'notification_reads',
    'profiles',
    'recurring_amounts',
    'recurring_items',
    'recurring_overrides',
    'recurring_payments',
    'savings_goals',
    'savings_movements',
    'transactions',
  ]);
  expect(backup.data.transactions).toMatchObject([{ amount_cents: 123456, description: '=1+1' }]);
});

test('a start date after the end date is refused', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./mais');
  await page.getByLabel('De').fill('2027-02-01');
  await page.getByLabel('Até').fill('2027-01-01');
  await page.getByRole('button', { name: 'Exportar lançamentos (CSV)' }).click();
  await expect(page.getByText('A data inicial precisa vir antes da final.')).toBeVisible();
});
