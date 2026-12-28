import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { startDemo } from './helpers';

test('closing: informed total, reopen keeps it, history shows the month', async ({ page }) => {
  await startDemo(page);
  await page.goto('./fechamento');
  await expect(page.getByRole('heading', { name: /^Fechamento de / })).toBeVisible();

  await expect(page.getByRole('list', { name: 'O que mudou' })).toContainText('Maior gasto do mês');

  await page.getByRole('button', { name: 'Informar o total de Mercado' }).click();
  await page.getByLabel('Total de Mercado no extrato').fill('999,99');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: /^(Tudo certo, f|F)echar / }).click();

  await expect(page.getByText('Mês fechado.')).toBeVisible();
  const row = page
    .getByRole('list', { name: 'Categorias' })
    .getByRole('listitem')
    .filter({ hasText: 'Mercado' });
  await expect(row).toContainText('R$ 999,99');
  await expect(row).toContainText('lançado R$');
  await expect(row).toContainText('Passou R$ 99,99');

  await page.getByRole('button', { name: 'Opções do fechamento' }).click();
  await page.getByRole('menuitem', { name: 'Reabrir mês' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reabrir' }).click();
  await expect(page.getByLabel('Total de Mercado no extrato')).toHaveValue('999,99');

  await page.getByRole('link', { name: 'Voltar para Histórico' }).click();
  await expect(page.getByText('Saldo acumulado')).toBeVisible();
  await expect(page.getByText('Não fechado').first()).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
