import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpConfirmed } from './helpers';

/** Dia do mês de amanhã em São Paulo, no máximo 28 (vale em qualquer mês). */
function tomorrowDay() {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    new Date(),
  );
  return String(Math.min(Number(today.slice(8, 10)) + 1, 28));
}

async function create(
  page: Page,
  button: string,
  fields: Record<string, string>,
  category?: string,
) {
  await page.getByRole('button', { name: button }).first().click();
  const dialog = page.getByRole('dialog');
  for (const [label, value] of Object.entries(fields)) await dialog.getByLabel(label).fill(value);
  if (category) await dialog.getByText(category, { exact: true }).click();
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
}

test('home shows the forecast, budget state and what is due soon', async ({ page }) => {
  await signUpConfirmed(page);

  await page.goto('./receitas');
  await create(page, 'Nova receita', { Nome: 'Salário', Valor: '5.000' });
  await page.goto('./fixos');
  await create(
    page,
    'Novo fixo',
    { Nome: 'Aluguel', Valor: '1.000', 'Dia de vencimento (opcional)': tomorrowDay() },
    'Moradia',
  );
  await page.goto('./orcamento');
  await page.getByRole('button', { name: 'Mercado', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Teto').fill('500');
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await create(page, 'Lançar', { Valor: '650' }, 'Mercado');

  await page.getByRole('link', { name: 'Início' }).first().click();
  await expect(page.getByText('Sobra prevista')).toBeVisible();
  await expect(page.getByText('R$ 3.350,00')).toBeVisible();
  await expect(page.getByText('Entra R$ 5.000,00 · Sai R$ 1.650,00')).toBeVisible();
  await expect(page.getByText(/↑ R\$\s5\.000,00 de entradas vs/)).toBeVisible();
  const budget = page.getByRole('region', { name: 'Orçamento do mês' });
  await expect(budget.getByRole('listitem').filter({ hasText: 'Mercado' })).toContainText(
    'Passou R$ 150,00',
  );
  const due = page.getByRole('region', { name: 'Vence nos próximos 7 dias' });
  await expect(due.getByRole('listitem').filter({ hasText: 'Aluguel' })).toBeVisible();
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  await due.getByRole('button', { name: /Marcar como pago/ }).click();
  await page
    .getByRole('dialog', { name: 'Marcar como pago' })
    .getByRole('button', { name: 'Confirmar' })
    .click();
  await expect(due.getByText('Nada vence nos próximos 7 dias.')).toBeVisible();
});
