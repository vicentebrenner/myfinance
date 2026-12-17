import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpConfirmed } from './helpers';

function row(page: Page, name: string) {
  return page.getByRole('listitem').filter({ hasText: name });
}

async function setBudget(page: Page, name: string, amount: string) {
  await page.getByRole('button', { name, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Teto do orçamento' });
  await dialog.getByLabel('Teto').fill(amount);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
}

test('budget shows the state, copies from the previous month and undoes a removal', async ({
  page,
}) => {
  await signUpConfirmed(page);
  await page.getByRole('link', { name: 'Mais' }).first().click();
  await page.getByRole('link', { name: 'Orçamento' }).click();
  await expect(row(page, 'Mercado')).toContainText('Sem orçamento');

  await setBudget(page, 'Mercado', '500');
  await expect(row(page, 'Mercado')).toContainText('Ok');
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  await page.getByRole('button', { name: 'Lançar' }).first().click();
  const launch = page.getByRole('dialog', { name: 'Novo lançamento' });
  await launch.getByLabel('Valor').fill('650');
  await launch.getByText('Mercado', { exact: true }).click();
  await launch.getByRole('button', { name: 'Salvar' }).click();
  await expect(launch).toBeHidden();
  await expect(row(page, 'Mercado')).toContainText('Passou R$ 150,00');
  await expect(row(page, 'Mercado')).toContainText('R$ 650,00 de R$ 500,00');

  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await page.getByRole('button', { name: 'Copiar do mês anterior' }).click();
  await expect(page.getByText('1 orçamento copiado.')).toBeVisible();
  await expect(row(page, 'Mercado')).toContainText('R$ 0,00 de R$ 500,00');

  await page.getByRole('button', { name: 'Mercado', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Teto do orçamento' })
    .getByRole('button', { name: 'Remover' })
    .click();
  await expect(page.getByText('Orçamento removido.')).toBeVisible();
  await expect(row(page, 'Mercado')).toContainText('Sem orçamento');
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(row(page, 'Mercado')).toContainText('R$ 0,00 de R$ 500,00');
});
