import { describe, expect, it } from 'vitest';
import type { Cell } from '../../lib/xlsx';
import { detect, type Fixed, type Transactions } from './detect';
import { buildRows } from './mapping';

const one = (rows: Cell[][]) => detect([{ name: null, rows }]) as Transactions;

describe('finding the columns', () => {
  it('uses the header of a bank statement and skips the lines before it', () => {
    const found = one([
      ['Extrato de dezembro'],
      [],
      ['Data', 'Histórico', 'Valor (R$)', 'Saldo'],
      ['01/12/2026', 'Mercado', '-30,00', '970,00'],
    ]);
    expect(found.tables[0]!.headerRow).toBe(2);
    expect(found.mapping).toMatchObject({ date: 0, description: 1, amount: 2 });
  });

  it('reads the content when the headers say nothing', () => {
    const found = one([
      ['Quando', 'Onde', 'Código', 'Quanto'],
      ['01/12/2026', 'Mercado', '1001', 'R$ 30,00'],
      ['02/12/2026', 'Padaria', '1002', 'R$ 8,50'],
    ]);
    expect(found.mapping).toMatchObject({ date: 0, description: 1, amount: 3 });
    expect(found.options).toEqual({ date: [0], amount: [3] });
  });

  it('works without any header', () => {
    const found = one([
      ['Mercado', 45.9, new Date('2026-12-01T00:00:00Z')],
      ['Padaria', 8, new Date('2026-12-02T00:00:00Z')],
    ]);
    expect(buildRows(found.tables, found.mapping).good.map((r) => r.description)).toEqual([
      'Mercado',
      'Padaria',
    ]);
  });

  it('asks only when two columns could be the amount', () => {
    const found = one([
      ['Quando', 'Onde', 'Cheio', 'Pago'],
      ['01/12/2026', 'Mercado', '35,00', '30,00'],
    ]);
    expect(found.options).toEqual({ date: [0], amount: [2, 3] });
  });

  it('understands separate columns for money in and out', () => {
    const found = one([
      ['Data', 'Descrição', 'Entrada', 'Saída'],
      ['01/12/2026', 'Salário', '1.000,00', ''],
      ['02/12/2026', 'Mercado', '', '30,00'],
    ]);
    const { good } = buildRows(found.tables, found.mapping);
    expect(good.map((r) => [r.kind, r.amount_cents])).toEqual([
      ['income', 100000],
      ['expense', 3000],
    ]);
  });

  it('is unsure about the sign of a card bill, where spending is positive', () => {
    const found = one([
      ['date', 'title', 'amount'],
      ['2026-12-01', 'Mercado', '30.00'],
      ['2026-12-02', 'Padaria', '8.00'],
      ['2026-12-03', 'Pagamento recebido', '-38.00'],
    ]);
    expect(buildRows(found.tables, found.mapping).unsureSign).toBe(true);
    const kinds = buildRows(found.tables, found.mapping, 'expense').good.map((r) => r.kind);
    expect(kinds).toEqual(['expense', 'expense', 'income']);
  });

  it('joins one tab per month and leaves other tabs out', () => {
    const header = ['Data', 'Nome', 'Valor'];
    const found = detect([
      {
        name: 'Resumo',
        rows: [
          ['Mês', 'Total'],
          ['Jan', 10],
        ],
      },
      { name: 'Jan', rows: [header, ['01/01/2026', 'a', 1]] },
      { name: 'Fev', rows: [header, ['01/02/2026', 'b', 2]] },
      {
        name: 'Caixinha',
        rows: [
          ['Data', 'Caixinha', 'Valor'],
          ['01/02/2026', 'c', 3],
        ],
      },
    ]) as Transactions;
    expect(found.tables.map((t) => t.sheet)).toEqual(['Jan', 'Fev']);
  });

  it('does not take the warranty for the date of the purchase', () => {
    const found = one([
      ['Data', 'Tipo', 'Categoria', 'Descrição', 'Valor', 'Garantia até'],
      ['05/12/2026', 'Gasto', 'Lazer', 'Fone', 350, '05/12/2027'],
    ]);
    expect(found.mapping.date).toBe(0);
    expect(found.options.date).toEqual([0]);
  });

  it('says it found nothing when there is no date and no monthly bill', () => {
    expect(
      one([
        ['Nome', 'Nota'],
        ['Ana', 10],
      ]),
    ).toBeNull();
  });
});

it('turns a monthly budget without dates into fixed expenses and income', () => {
  const found = detect([
    { name: 'Resumo', rows: [['Resumo 2027'], ['Indicador', 'Jan'], ['Receitas', 100]] },
    {
      name: 'Gastos Fixos',
      rows: [
        ['Gastos Fixos Mensais - 2027'],
        ['Descrição', 'Categoria', 'Dia venc.', 'Valor mensal (R$)', 'Jan'],
        ['Internet', 'Contas', 10, 99.9, 99.9],
        ['Streaming', 'Assinaturas', null, 20, 20],
        ['Total', null, null, 119.9, 119.9],
      ],
    },
    {
      name: 'Receitas',
      rows: [
        ['Fonte de renda', 'Valor mensal (R$)'],
        ['Salário', 1000],
      ],
    },
  ]) as Fixed;
  expect(found.year).toBe(2027);
  expect(
    found.items.map((i) => [i.kind, i.name, i.amount_cents, i.due_day, i.categoryName]),
  ).toEqual([
    ['expense', 'Internet', 9990, 10, 'Contas'],
    ['expense', 'Streaming', 2000, null, 'Assinaturas'],
    ['income', 'Salário', 100000, null, null],
  ]);
});
