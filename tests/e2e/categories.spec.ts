import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { signUpConfirmed } from './helpers';

test('categories can be created, renamed, reordered, archived and restored', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./configuracoes');
  await page.getByRole('link', { name: 'Organizar' }).click();
  const active = page.getByRole('list', { name: 'Categorias ativas' });
  await expect(active.getByRole('listitem')).toHaveCount(11);

  await page.getByLabel('Nova categoria').fill('Pets');
  await page.getByRole('button', { name: 'Criar' }).click();
  await expect(active.getByRole('listitem')).toHaveCount(12);
  await expect(active.getByRole('listitem').last()).toContainText('Pets');

  await page.getByRole('button', { name: 'Editar Pets' }).click();
  const edit = page.getByRole('dialog', { name: 'Editar categoria' });
  await edit.getByLabel('Nome').fill('Pet');
  await edit.getByRole('button', { name: 'Salvar' }).click();
  await expect(active.getByText('Pet', { exact: true })).toBeVisible();

  // No celular a ordem muda arrastando; os botões de subir e descer ficam para telas maiores.
  if (page.viewportSize()!.width >= 640) {
    await page.getByRole('button', { name: 'Subir Pet' }).click();
    await expect(active.getByRole('listitem').nth(10)).toContainText('Pet');
  }

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  await page.getByLabel('Nova categoria').fill('mercado');
  await page.getByRole('button', { name: 'Criar' }).click();
  await expect(page.getByText('Já existe uma categoria com esse nome.')).toBeVisible();

  await page.getByRole('button', { name: 'Arquivar Pet' }).click();
  await page.getByText('Arquivadas (1)').click();
  const archived = page.getByRole('list', { name: 'Categorias arquivadas' });
  await expect(archived.getByText('Pet', { exact: true })).toBeVisible();
  await expect(active.getByRole('listitem')).toHaveCount(11);

  await page.getByRole('button', { name: 'Lançar' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Novo lançamento' });
  await expect(dialog.getByText('Mercado', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Pet', { exact: true })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Fechar' }).click();

  await page.getByRole('button', { name: 'Restaurar Pet' }).click();
  await expect(active.getByText('Pet', { exact: true })).toBeVisible();
});
