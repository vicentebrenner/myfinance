import { expect, test } from '@playwright/test';
import { startDemo } from './helpers';

test('forecast: six months and the installment that ends', async ({ page }) => {
  await startDemo(page);
  await page.goto('./mais');
  await page.getByRole('link', { name: 'Próximos meses' }).click();

  const months = page.getByRole('list', { name: 'Previsão por mês' }).locator(':scope > li');
  await expect(months).toHaveCount(6);
  // 5.200,00 − (1.500,00 + 99,90 + 49,90 + 39,90 + 350,00)
  await expect(months.first()).toContainText('R$ 2.039,70');
  await expect(months.first()).toContainText('R$ 3.160,30');
  await expect(
    page.getByRole('list', { name: 'Compromissos que terminam' }).getByRole('listitem'),
  ).toContainText(/Notebook\s*termina em/);
});

test('notifications: the bell counts, reading removes, reload does not bring it back', async ({
  page,
}) => {
  await startDemo(page);
  await page.getByRole('link', { name: /^Notificações, \d+$/ }).click();
  const closing = page.getByRole('listitem').filter({ hasText: 'ainda não foi fechado' });
  await expect(closing).toBeVisible();
  await closing.getByRole('button', { name: /^Marcar como lida/ }).click();
  await expect(closing).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Notificações' })).toBeVisible();
  await expect(page.getByTestId('skeleton')).toHaveCount(0);
  await expect(closing).toHaveCount(0);

  const all = page.getByRole('button', { name: 'Marcar todas como lidas' });
  if (await all.isVisible()) await all.click();
  else {
    const one = page.getByRole('button', { name: /^Marcar como lida/ });
    if (await one.isVisible()) await one.click();
  }
  await expect(page.getByText('Nada para avisar agora.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Notificações', exact: true })).toBeVisible();
});
