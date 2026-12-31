import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpConfirmed } from './helpers';

interface NewItem {
  name: string;
  amount: string;
  category?: string;
  day?: string;
  installments?: string;
}

async function createItem(
  page: Page,
  item: NewItem,
  button = 'Novo fixo',
  title = 'Novo gasto fixo',
) {
  await page.getByRole('button', { name: button }).first().click();
  const dialog = page.getByRole('dialog', { name: title });
  await dialog.getByLabel('Nome').fill(item.name);
  if (item.installments) {
    await dialog.getByText('Parcelado', { exact: true }).click();
    await dialog.getByLabel('Número de parcelas').fill(item.installments);
  }
  await dialog.getByLabel(/^Valor/).fill(item.amount);
  if (item.category) await dialog.getByText(item.category, { exact: true }).click();
  if (item.day) await dialog.getByLabel('Dia de vencimento (opcional)').fill(item.day);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
}

function row(page: Page, name: string) {
  return page.getByRole('listitem').filter({ hasText: name });
}

test('fixed expenses are created and show the installment number', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./fixos');
  await expect(page.getByText('Nenhum gasto fixo neste mês.')).toBeVisible();

  await createItem(page, { name: 'Internet', amount: '99,90', category: 'Contas', day: '10' });
  await expect(row(page, 'Internet')).toContainText('R$ 99,90');
  await expect(row(page, 'Internet')).toContainText('dia 10');
  await expect(row(page, 'Internet')).toContainText(/Pendente|Atrasado/);

  await createItem(page, {
    name: 'Notebook',
    amount: '300',
    category: 'Lazer',
    installments: '10',
  });
  await expect(row(page, 'Notebook')).toContainText('parcela 1 de 10');
  await expect(page.getByRole('region', { name: 'Total do mês' })).toContainText('R$ 399,90');
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await expect(row(page, 'Notebook')).toContainText('parcela 3 de 10');
});

test('mark as paid, unmark with undo, and see the commitment', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./fixos');
  await createItem(page, { name: 'Internet', amount: '99,90', category: 'Contas', day: '10' });
  await createItem(page, {
    name: 'Notebook',
    amount: '300',
    category: 'Lazer',
    installments: '10',
  });

  const check = page.getByRole('checkbox', { name: 'Pago: Internet' });
  await check.click();
  await expect(check).toBeChecked();
  await page.getByRole('button', { name: 'Mudar valor ou data' }).click();
  const dialog = page.getByRole('dialog', { name: 'Internet' });
  await expect(dialog.getByLabel('Valor pago')).toHaveValue('99,90');
  await dialog.getByLabel('Valor pago').fill('89,90');
  await expect(dialog.getByText('Vira o valor deste mês.')).toBeVisible();
  const axe = await new AxeBuilder({ page }).include('dialog').analyze();
  expect(axe.violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Confirmar' }).click();
  await expect(dialog).toBeHidden();
  await expect(row(page, 'Internet')).toContainText('Pago em');
  await expect(row(page, 'Internet')).toContainText('R$ 89,90');

  await check.click();
  await expect(page.getByText('Pagamento desmarcado.')).toBeVisible();
  await expect(row(page, 'Internet')).toContainText(/Pendente|Atrasado/);
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(row(page, 'Internet')).toContainText('Pago em');

  // Do mês atual até dezembro: Internet (89,90 neste mês, 99,90 nos outros) e as 10 parcelas.
  // Em dezembro, o cartão mostra o ano seguinte, já sem a primeira parcela.
  const month = Number(new Date().toLocaleDateString('en-US', { month: 'numeric' }));
  const rest = 12 - month;
  const cents =
    month === 12 ? 12 * 9990 + 9 * 30000 : 8990 + rest * 9990 + Math.min(rest + 1, 10) * 30000;
  await expect(page.getByRole('region', { name: /^Comprometido/ })).toContainText(
    (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
  );
});

async function edit(page: Page, name: string) {
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  return page.getByRole('dialog', { name: 'Editar gasto fixo' });
}

test('from now on keeps past months, this month only, end and delete', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./fixos');
  await createItem(page, { name: 'Internet', amount: '99,90', category: 'Contas' });
  const next = page.getByRole('button', { name: 'Próximo mês' });
  const previous = page.getByRole('button', { name: 'Mês anterior' });

  await next.click();
  let dialog = await edit(page, 'Internet');
  await dialog.getByLabel('Valor').fill('109,90');
  const axe = await new AxeBuilder({ page }).include('dialog').analyze();
  expect(axe.violations).toEqual([]);
  await dialog.getByText('Daqui pra frente').click();
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
  await expect(row(page, 'Internet')).toContainText('R$ 109,90');
  await previous.click();
  await expect(row(page, 'Internet')).toContainText('R$ 99,90');

  await next.click();
  await next.click();
  dialog = await edit(page, 'Internet');
  await dialog.getByLabel('Valor').fill('0');
  await dialog.getByText('Só este mês').click();
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(row(page, 'Internet')).toContainText('R$ 0,00');
  await next.click();
  await expect(row(page, 'Internet')).toContainText('R$ 109,90');

  await previous.click();
  await previous.click();
  dialog = await edit(page, 'Internet');
  await dialog.getByRole('button', { name: 'Encerrar' }).click();
  const end = page.getByRole('dialog', { name: 'Encerrar' });
  await end.getByRole('button', { name: 'Encerrar' }).click();
  await expect(page.getByText('Item encerrado.')).toBeVisible();
  await next.click();
  await expect(page.getByText('Nenhum gasto fixo neste mês.')).toBeVisible();

  await previous.click();
  await previous.click();
  dialog = await edit(page, 'Internet');
  await dialog.getByRole('button', { name: 'Apagar' }).click();
  const confirm = page.getByRole('dialog', { name: 'Apagar de todos os meses?' });
  await expect(confirm).toContainText('Os meses passados vão mudar.');
  await confirm.getByRole('button', { name: 'Apagar de todos os meses' }).click();
  await expect(page.getByText('Nenhum gasto fixo neste mês.')).toBeVisible();
});

test('incomes are listed and can be marked as received', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./receitas');
  await expect(page.getByText('Nenhuma renda neste mês.')).toBeVisible();
  await createItem(page, { name: 'Salário', amount: '5.000' }, 'Nova renda', 'Nova renda');
  await expect(row(page, 'Salário')).toContainText('R$ 5.000,00');
  await page.getByRole('checkbox', { name: 'Recebido: Salário' }).click();
  await expect(row(page, 'Salário')).toContainText('Recebido em');
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
});

test('a yearly bill comes back next year and asks for the new amount', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./fixos');
  await page.getByRole('button', { name: 'Novo fixo' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Novo gasto fixo' });
  await dialog.getByLabel('Nome').fill('IPVA');
  await dialog.getByText('Contas', { exact: true }).click();
  await dialog.getByText('Todo ano', { exact: true }).click();
  await dialog.getByLabel('Valor de cada vez').fill('200');
  await dialog.getByLabel('Em quantas vezes').fill('2');
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(row(page, 'IPVA')).toContainText('parcela 1 de 2 · todo ano');

  const next = page.getByRole('button', { name: 'Próximo mês' });
  await next.click();
  await expect(row(page, 'IPVA')).toContainText('parcela 2 de 2');
  await next.click();
  await expect(page.getByText('Nenhum gasto fixo neste mês.')).toBeVisible();
  for (let i = 0; i < 10; i++) await next.click();
  await expect(row(page, 'IPVA')).toContainText('valor do ano passado');

  await row(page, 'IPVA').getByRole('button', { name: /^IPVA/ }).click();
  const edit = page.getByRole('dialog', { name: 'Editar gasto fixo' });
  await expect(edit.getByText(/ainda é o valor do ano passado/)).toBeVisible();
  await edit.getByLabel('Valor de cada vez').fill('390');
  await edit.getByLabel('Em quantas vezes').fill('1');
  await edit.getByRole('button', { name: 'Salvar' }).click();
  await expect(row(page, 'IPVA')).toContainText('R$ 390,00');
  await expect(row(page, 'IPVA')).not.toContainText('valor do ano passado');
  await next.click();
  await expect(page.getByText('Nenhum gasto fixo neste mês.')).toBeVisible();
});

test('a weekly bill adds up the visits of each month', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./fixos');
  await page.getByRole('button', { name: 'Novo fixo' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Novo gasto fixo' });
  await dialog.getByLabel('Nome').fill('Diarista');
  await dialog.getByText('Contas', { exact: true }).click();
  await dialog.getByText('Por semana', { exact: true }).click();
  await dialog.getByLabel('Valor de cada vez').fill('150');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog.getByText('Escolha o primeiro dia.')).toBeVisible();
  await dialog.getByRole('button', { name: /^Primeiro dia/ }).click();
  await dialog.getByRole('button', { name: 'Hoje' }).click();
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();

  // O mês que vem, inteiro: conta os dias iguais ao de hoje.
  const today = new Date(
    `${new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })}T00:00:00Z`,
  );
  const day = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1));
  const month = day.getUTCMonth();
  let times = 0;
  for (; day.getUTCMonth() === month; day.setUTCDate(day.getUTCDate() + 1))
    if (day.getUTCDay() === today.getUTCDay()) times += 1;
  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await expect(row(page, 'Diarista')).toContainText(`${times} × R$ 150,00`);
  await expect(row(page, 'Diarista')).toContainText(`R$ ${times * 150},00`);

  const form = await edit(page, 'Diarista');
  await expect(form.getByLabel('Valor de cada vez')).toHaveValue('150,00');
  await expect(form.getByLabel('Dia de vencimento (opcional)')).toBeHidden();
  await form.getByLabel('Valor de cada vez').fill('160');
  await form.getByText('Daqui pra frente').click();
  await form.getByRole('button', { name: 'Salvar' }).click();
  await expect(row(page, 'Diarista')).toContainText(`${times} × R$ 160,00`);
});

test('a 35-year loan and the month to check the rent', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./fixos');
  await createItem(page, {
    name: 'Casa',
    amount: '2000',
    category: 'Moradia',
    installments: '420',
  });
  await expect(row(page, 'Casa')).toContainText('parcela 1 de 420');

  await createItem(page, { name: 'Aluguel', amount: '1800', category: 'Moradia' });
  let dialog = await edit(page, 'Aluguel');
  await dialog.getByLabel('Mês do reajuste (opcional)').selectOption('3');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
  dialog = await edit(page, 'Aluguel');
  await expect(dialog.getByLabel('Mês do reajuste (opcional)')).toHaveValue('3');
});
