import { expect, test } from '@playwright/test';
import { startDemo } from './helpers';

test('forecast: six months and the installment that ends', async ({ page }) => {
  await startDemo(page);
  await page.getByRole('link', { name: 'Planejamento' }).first().click();
  await page.getByRole('link', { name: /^Próximos meses/ }).click();

  const months = page.getByRole('list', { name: 'Previsão por mês' }).locator(':scope > li');
  await expect(months).toHaveCount(6);
  // 5.200,00 − (1.500,00 + 99,90 + 49,90 + 39,90 + 350,00)
  await expect(months.first()).toContainText('R$ 2.039,70');
  // Sem orçamento em janeiro, vale o último definido: 1.600,00.
  await expect(months.first()).toContainText('Orçamento estimado');
  await expect(months.first()).toContainText('R$ 1.560,30');
});

test('notifications: the bell counts, reading removes, reload does not bring it back', async ({
  page,
}) => {
  await startDemo(page);
  const bell = page.getByRole('button', { name: /^Notificações/ });
  await expect(bell).toHaveAccessibleName(/, \d+$/);
  await bell.click();
  const late = page.getByRole('listitem').filter({ hasText: 'Streaming está atrasado' });
  await late.getByRole('button', { name: /^Marcar como lida/ }).click();
  await expect(late).toHaveCount(0);

  // O endereço antigo da página abre o painel.
  await page.goto('./notificacoes');
  await expect(page.getByRole('button', { name: /^Notificações/ })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(late).toHaveCount(0);

  const all = page.getByRole('button', { name: 'Marcar todas como lidas' });
  const one = page.getByRole('button', { name: /^Marcar como lida:/ });
  await expect(one.first()).toBeVisible();
  if (await all.isVisible()) await all.click();
  else await one.click();
  await expect(page.getByText('Tudo em dia')).toBeVisible();
  await expect(bell).toHaveAccessibleName('Notificações');
});
