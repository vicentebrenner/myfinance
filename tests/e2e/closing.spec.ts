import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { startDemo } from './helpers';

test('closing: informed total, reopen keeps it, history shows the month', async ({ page }) => {
  await startDemo(page);
  const suggestion = page.getByRole('region', { name: 'Fechamento do mês' });
  await suggestion.getByRole('link', { name: /^Fechar / }).click();
  await expect(page.getByRole('heading', { name: /^Fechamento de / })).toBeVisible();

  const mercado = page.getByRole('group', { name: 'Mercado' });
  await mercado.getByLabel('Informar o total real').check();
  await mercado.getByLabel('Total real de Mercado').fill('999,99');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'Fechar mês' }).click();

  await expect(page.getByRole('region', { name: 'Resultado' })).toBeVisible();
  const row = page.getByRole('list', { name: 'Categorias' }).getByRole('listitem').filter({
    hasText: 'Mercado',
  });
  await expect(row).toContainText('Considerado R$ 999,99');
  await expect(row).toContainText('Total ajustado no fechamento.');
  await expect(row).toContainText('Passou R$ 99,99');

  await page.getByRole('button', { name: 'Reabrir mês' }).click();
  await expect(page.getByLabel('Total real de Mercado')).toHaveValue('999,99');

  await page.getByRole('link', { name: '‹ Histórico' }).click();
  await expect(page.getByRole('region', { name: 'Saldo acumulado' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Fechar mês de / }).first()).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
