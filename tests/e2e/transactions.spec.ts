import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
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
