import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpConfirmed } from './helpers';

test('quick launch saves an expense in a few taps', async ({ page }) => {
  await signUpConfirmed(page);
  await page.getByRole('button', { name: 'Lançar' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Novo lançamento' });
  await expect(dialog.getByLabel('Valor')).toBeFocused();
  await page.keyboard.type('12,50');
  await dialog.getByText('Mercado').click();
  const axe = await new AxeBuilder({ page }).include('dialog').analyze();
  expect(axe.violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Lançamento salvo.')).toBeVisible();
  await expect(dialog).toBeHidden();
});

async function launch(
  page: Page,
  entry: { amount: string; category?: string; description?: string },
) {
  await page.getByRole('button', { name: 'Lançar' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Novo lançamento' });
  if (!entry.category) await dialog.getByText('Entrada', { exact: true }).click();
  await dialog.getByLabel('Valor').fill(entry.amount);
  if (entry.category) await dialog.getByText(entry.category, { exact: true }).click();
  if (entry.description) await dialog.getByLabel('Descrição (opcional)').fill(entry.description);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
}

test('an expense that repeats becomes a one-tap suggestion', async ({ page }) => {
  await signUpConfirmed(page);
  await launch(page, { amount: '30', category: 'Mercado', description: 'feira' });
  await launch(page, { amount: '12,50', category: 'Mercado', description: 'feira' });

  await page.getByRole('button', { name: 'Lançar' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Novo lançamento' });
  await dialog.getByRole('group', { name: 'Repetir um gasto' }).getByRole('button').click();
  await expect(dialog.getByLabel('Valor')).toHaveValue('12,50');
  await expect(dialog.getByLabel('Descrição (opcional)')).toHaveValue('feira');
  await expect(dialog.getByRole('radio', { name: 'Mercado' })).toBeChecked();
  const save = dialog.getByRole('button', { name: 'Salvar' });
  await expect(save).toBeInViewport({ ratio: 1 });
  await save.click();
  await expect(dialog).toBeHidden();

  await page.getByRole('link', { name: 'Lançamentos' }).first().click();
  await expect(page.getByText('−R$ 55,00')).toBeVisible();
});

test('the list searches, filters, edits, deletes and undoes', async ({ page }) => {
  await signUpConfirmed(page);
  await launch(page, { amount: '12,50', category: 'Mercado', description: 'feira' });
  await launch(page, { amount: '40', category: 'Lazer', description: 'cinema' });
  await launch(page, { amount: '1.000', description: 'freela' });

  await page.getByRole('link', { name: 'Lançamentos' }).first().click();
  // Uma lista por dia; aqui tudo é de hoje.
  const list = page.getByRole('list', { name: 'Hoje' });
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await expect(list.getByText('−R$ 12,50')).toBeVisible();
  await expect(list.getByText('+R$ 1.000,00')).toBeVisible();
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  await page.getByLabel('Pesquisar').fill('cine');
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list.getByText('cinema')).toBeVisible();
  await page.getByLabel('Pesquisar').fill('');

  await page.getByRole('button', { name: 'Entradas' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list.getByText('freela')).toBeVisible();
  await page.getByRole('button', { name: 'Todos' }).click();

  await list.getByText('feira').click();
  const edit = page.getByRole('dialog', { name: 'Editar lançamento' });
  await edit.getByLabel('Valor').fill('15');
  await edit.getByRole('button', { name: 'Salvar' }).click();
  await expect(list.getByText('−R$ 15,00')).toBeVisible();

  await list.getByText('cinema').click();
  await edit.getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByText('Lançamento apagado.')).toBeVisible();
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(list.getByText('cinema')).toBeVisible();
  await expect(list.getByRole('listitem')).toHaveCount(3);

  await page.getByRole('button', { name: 'Mês anterior' }).click();
  await expect(page.getByText(/^Nenhum lançamento/)).toBeVisible();
});
