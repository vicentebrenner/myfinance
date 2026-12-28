import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { signUpConfirmed, startDemo } from './helpers';

/** Hoje + n dias, em São Paulo. */
function day(n: number) {
  const date = new Date(Date.now() + n * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(date);
}
const brazilian = (iso: string) => iso.split('-').reverse().join('/');

async function addCard(page: Page, name: string, closing: string, due: string) {
  await page.goto('./cartoes');
  await page.getByRole('button', { name: /^(Adicionar|Novo) cartão$/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Novo cartão' });
  await dialog.getByLabel('Nome do cartão').fill(name);
  await dialog.getByLabel('Dia em que fecha').fill(closing);
  await dialog.getByLabel('Dia em que vence').fill(due);
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toHaveCount(0);
}

test('a card: installments, bill, editing and deleting', async ({ page }) => {
  await signUpConfirmed(page);
  await page.goto('./cartoes');
  await page.getByRole('button', { name: 'Adicionar cartão' }).click();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Digite o nome do cartão.')).toBeVisible();
  await expect(page.getByText('Digite um dia de 1 a 31.')).toHaveCount(2);

  // Até 28, para fevereiro não juntar duas parcelas na mesma fatura.
  const closes = Math.min(Number(day(2).slice(8)), 28);
  await addCard(page, 'Nubank', String(closes), day(12).slice(8));
  await expect(page.getByText('Nenhuma compra nesta fatura.')).toBeVisible();

  await page.goto('./lancamentos');
  await page
    .getByRole('button', { name: /^(Lançar|Novo lançamento)$/ })
    .locator('visible=true')
    .first()
    .click();
  const form = page.getByRole('dialog', { name: 'Novo lançamento' });
  await form.getByLabel('Valor').fill('300,00');
  await form.getByText('Compras', { exact: true }).click();
  await form.getByLabel('Descrição (opcional)').fill('Fone');
  await form.getByLabel('Pago com').selectOption({ label: 'Cartão Nubank' });
  await form.getByLabel('Parcelas').selectOption('3');
  expect((await new AxeBuilder({ page }).include('dialog').analyze()).violations).toEqual([]);
  await form.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Lançamento salvo.')).toBeVisible();

  await page.goto('./cartoes');
  const bill = page.getByRole('region', { name: 'Fatura Nubank' });
  await expect(bill.getByText('R$ 100,00')).toBeVisible();
  await expect(bill.getByText(/^Aberta: fecha em /)).toBeVisible();
  await expect(page.getByRole('button', { name: /Fone \(1\/3\)/ })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await page.getByRole('button', { name: /Fone \(2\/3\)/ }).click();
  await page.getByRole('button', { name: 'Apagar todas as parcelas' }).click();
  await expect(page.getByText('Parcelas apagadas.')).toBeVisible();
  await expect(page.getByText('Nenhuma compra nesta fatura.')).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByRole('button', { name: /Fone \(2\/3\)/ })).toBeVisible();

  await page.getByRole('button', { name: 'Opções do cartão Nubank' }).click();
  await page.getByRole('menuitem', { name: 'Excluir cartão' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByText('Nenhum cartão cadastrado.')).toBeVisible();
  await page.goto('./lancamentos');
  await expect(page.getByRole('button', { name: /Fone \(1\/3\)/ })).toBeVisible();
});

test('importing: the bill goes to the card and its payment does not count twice', async ({
  page,
}) => {
  await signUpConfirmed(page);
  // Fechou ontem e vence em 2 dias: pede para pagar.
  await addCard(page, 'Visa', day(-1).slice(8), day(2).slice(8));
  const open = async (lines: string[]) => {
    await page.goto('./lancamentos?importar');
    const dialog = page.getByRole('dialog', { name: 'Importar planilha' });
    await dialog.getByLabel('Arquivo da planilha').setInputFiles({
      name: 'arquivo.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(['Data;Descrição;Categoria;Valor', ...lines].join('\n')),
    });
    return dialog;
  };
  const bought = brazilian(day(-5));
  const bill = await open([
    `${bought};Mercado do Zé;Mercado;80,00`,
    `${bought};Farmácia;Saúde;20,00`,
    `${bought};Pagamento recebido;;-500,00`,
  ]);
  await bill.getByRole('button', { name: /Gasto/ }).click();
  await expect(bill.getByLabel('Esses gastos foram pagos com')).toHaveValue(/.+/);
  await expect(bill.getByText('Gastos: 2 · Entradas: 0')).toBeVisible();
  await bill.getByRole('button', { name: 'Importar', exact: true }).click();
  await bill.getByRole('button', { name: 'Pronto' }).click();

  const statement = await open([
    `${bought};Pagamento de fatura;Contas;-100,00`,
    `${bought};Padaria;Alimentação;-7,00`,
  ]);
  await expect(statement.getByText('Gastos: 1 · Entradas: 0')).toBeVisible();

  await page.goto('./inicio');
  await page.getByRole('link', { name: 'Ver fatura Visa' }).click();
  await expect(page.getByRole('region', { name: 'Fatura Visa' })).toContainText('R$ 100,00');
  await page.getByRole('button', { name: 'Marcar como paga' }).click();
  await expect(page.getByText(/^Paga em /)).toBeVisible();
  // Mudar o vencimento não troca a fatura paga; uma compra esquecida aparece nela.
  await page.getByRole('button', { name: 'Opções do cartão Visa' }).click();
  await page.getByRole('menuitem', { name: 'Editar cartão' }).click();
  const edit = page.getByRole('dialog', { name: 'Editar cartão' });
  await edit.getByLabel('Dia em que vence').fill(day(4).slice(8));
  await edit.getByRole('button', { name: 'Salvar' }).click();
  await expect(edit).toHaveCount(0);
  const late = await open([`${bought};Esquecida;Mercado;30,00`]);
  await late.getByLabel('Esses gastos foram pagos com').selectOption({ label: 'Cartão Visa' });
  await late.getByRole('button', { name: 'Importar', exact: true }).click();
  await late.getByRole('button', { name: 'Pronto' }).click();
  await page.goto(`./cartoes?mes=${day(4).slice(0, 7)}`);
  await expect(page.getByText('Entraram R$ 30,00 depois que você marcou como paga.')).toBeVisible();
  await page.goto('./inicio');
  await expect(page.getByText('Vence em 7 dias')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver fatura Visa' })).toHaveCount(0);
});

test('the demo has a card with purchases', async ({ page }) => {
  await startDemo(page);
  await page.goto('./cartoes');
  await expect(page.getByRole('region', { name: 'Fatura Visa' })).toBeVisible();
  await page.getByRole('button', { name: 'Mês anterior' }).click();
  await expect(page.getByRole('list', { name: 'Compras' })).toBeVisible();
});
