import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpConfirmed } from './helpers';

function row(page: Page, list: 'Com limite' | 'Sem limite definido', name: string) {
  return page.getByRole('list', { name: list }).getByRole('listitem').filter({ hasText: name });
}

test('budget shows what is left, copies from the previous month and undoes a removal', async ({
  page,
}) => {
  await signUpConfirmed(page);
  await page.getByRole('link', { name: 'Planejamento' }).first().click();
  await page.getByRole('link', { name: /^Orçamento/ }).click();
  await row(page, 'Sem limite definido', 'Mercado').getByRole('button').click();
  const dialog = page.getByRole('dialog', { name: 'Limite de Mercado' });
  await dialog.getByLabel('Limite do mês').fill('500');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  const mercado = row(page, 'Com limite', 'Mercado');
  await expect(mercado).toContainText('Restam R$ 500,00');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole('button', { name: 'Lançar' }).first().click();
  const launch = page.getByRole('dialog', { name: 'Novo lançamento' });
  await launch.getByLabel('Valor').fill('650');
  await launch.getByText('Mercado', { exact: true }).click();
  await launch.getByRole('button', { name: 'Salvar' }).click();
  await expect(launch).toBeHidden();
  await expect(mercado).toContainText('Passou R$ 150,00');
  await expect(mercado).toContainText('R$ 650,00 de R$ 500,00');

  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await page.getByRole('button', { name: 'Copiar do mês anterior' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Copiar', exact: true }).click();
  await expect(page.getByText('1 limite copiado.')).toBeVisible();
  await expect(mercado).toContainText('R$ 0,00 de R$ 500,00');

  await mercado.getByRole('button').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remover' }).click();
  await expect(page.getByText('Limite removido.')).toBeVisible();
  await expect(row(page, 'Sem limite definido', 'Mercado')).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(mercado).toContainText('R$ 0,00 de R$ 500,00');
});
