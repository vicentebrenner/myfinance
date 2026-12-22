import { expect, test } from '@playwright/test';
import { signIn as apiSignIn } from '../api/helpers';
import { PASSWORD, signUpConfirmed, startDemo } from './helpers';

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
  const email = await signUpConfirmed(page);
  const api = await apiSignIn(email, PASSWORD);
  const category = await api.from('categories').select('id').eq('name', 'Contas').single();
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  for (const name of ['Água', 'Luz']) {
    const { error } = await api.rpc('create_recurring_item', {
      p_id: crypto.randomUUID(),
      p_kind: 'expense',
      p_schedule: 'open_ended',
      p_name: name,
      p_category_id: category.data!.id,
      p_due_day: Number(today.slice(8)),
      p_start_month: `${today.slice(0, 7)}-01`,
      p_amount_cents: 9990,
    });
    expect(error).toBeNull();
  }
  await page.reload();

  const bell = page.getByRole('button', { name: /^Notificações/ });
  await expect(bell).toHaveAccessibleName(/, \d+$/);
  await bell.click();
  const water = page.getByRole('listitem').filter({ hasText: 'Água vence em breve' });
  await water.getByRole('button', { name: /^Marcar como lida/ }).click();
  await expect(water).toHaveCount(0);

  // O endereço antigo da página abre o painel.
  await page.goto('./notificacoes');
  await expect(bell).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Luz vence em breve')).toBeVisible();
  await expect(water).toHaveCount(0);

  const all = page.getByRole('button', { name: 'Marcar todas como lidas' });
  if (await all.isVisible()) await all.click();
  else await page.getByRole('button', { name: /^Marcar como lida:/ }).click();
  await expect(page.getByText('Tudo em dia')).toBeVisible();
  await expect(bell).toHaveAccessibleName('Notificações');
});
