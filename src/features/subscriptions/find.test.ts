import { describe, expect, it } from 'vitest';
import {
  chargeName,
  findDoubleCharges,
  findFixedRows,
  findSubscriptions,
  isFixed,
  isSameBill,
  type Bill,
  type Charge,
} from './find';

let n = 0;
const charge = (occurred_on: string, description: string, amount_cents: number): Charge => ({
  id: `t${++n}`,
  occurred_on,
  description,
  amount_cents,
  category_id: 'c1',
});
const TODAY = '2026-12-27';
const months = ['2026-09', '2026-10', '2026-11', '2026-12'];
const monthly = (description: string, amounts: number[], day = '05') =>
  amounts.map((cents, i) => charge(`${months.at(i - amounts.length)}-${day}`, description, cents));

describe('chargeName', () => {
  it.each([
    ['PAG*SPOTIFY BR', 'spotify'],
    ['Netflix.com', 'netflix'],
    ['DL*GOOGLE YouTube', 'google youtube'],
    ['Spotify P3A2B1C', 'spotify'],
    ['Compra no débito - iFood Clube', 'ifood clube'],
    ['99 12', '99 12'],
    [
      'Transferência enviada pelo Pix - ANA SOUZA - •••.123.456-•• - NU PAGAMENTOS - IP',
      'ana souza',
    ],
    [null, ''],
  ])('%s → %s', (text, name) => expect(chargeName(text)).toBe(name));
});

describe('findSubscriptions', () => {
  it('finds a monthly charge even when the name changes a little', () => {
    const found = findSubscriptions(
      [
        charge('2026-10-05', 'PAG*SPOTIFY BR', 2190),
        charge('2026-11-05', 'Spotify P1A2B3C', 2190),
        charge('2026-12-06', 'SPOTIFY', 2190),
      ],
      TODAY,
    );
    expect(found).toEqual([
      {
        key: 'spotify',
        name: 'Spotify',
        amount_cents: 2190,
        category_id: 'c1',
        last_on: '2026-12-06',
        due_day: 6,
        next_on: '2027-01-06',
        raise: null,
        yearly: false,
      },
    ]);
  });

  it('two equal months are enough, two different amounts are not', () => {
    expect(findSubscriptions(monthly('Netflix', [3990, 3990]), TODAY)).toHaveLength(1);
    expect(findSubscriptions(monthly('Netflix', [3990, 4490]), TODAY)).toEqual([]);
  });

  it('shows the raise and ignores exchange rate noise', () => {
    const [raised] = findSubscriptions(monthly('Netflix', [3990, 3990, 3990, 4490]), TODAY);
    expect(raised!.raise).toEqual({ from_cents: 3990, on: '2026-12-05' });
    const [noise] = findSubscriptions(monthly('Claude', [11000, 11100, 11050]), TODAY);
    expect(noise!.raise).toBeNull();
  });

  it('keeps an older raise visible, but not a price drop', () => {
    const [older] = findSubscriptions(monthly('Netflix', [3990, 4490, 4490]), TODAY);
    expect(older!.raise).toEqual({ from_cents: 3990, on: '2026-11-05' });
    const [drop] = findSubscriptions(monthly('Netflix', [4490, 4490, 3990]), TODAY);
    expect(drop!.raise).toBeNull();
  });

  it('leaves out groceries, bills that change every month and installments', () => {
    expect(findSubscriptions(monthly('Mercado', [31000, 45210, 28790, 39000]), TODAY)).toEqual([]);
    const cafe = ['01', '02', '09'].flatMap((d) => monthly('Café', [900, 900, 900], d));
    expect(findSubscriptions(cafe, TODAY)).toEqual([]);
    const installments = months.map((m, i) => charge(`${m}-10`, `Loja ${i + 1}/10`, 5000));
    expect(findSubscriptions(installments, TODAY)).toEqual([]);
  });

  it('a date in the name is not an installment', () => {
    const dated = months.map((m) => charge(`${m}-10`, `Netflix 10/${m.slice(5)}`, 3990));
    expect(findSubscriptions(dated, TODAY)).toHaveLength(1);
  });

  it('shows the name with its accents', () => {
    const [found] = findSubscriptions(monthly('SEGURO SAÚDE', [9000, 9000]), TODAY);
    expect(found).toMatchObject({ key: 'seguro saude', name: 'Seguro Saúde' });
  });

  it('keeps names that already mix upper and lower case', () => {
    expect(findSubscriptions(monthly('iCloud', [1490, 1490]), TODAY)[0]!.name).toBe('iCloud');
  });

  it('a pause long ago does not hide it', () => {
    const rows = [charge('2025-08-05', 'Netflix', 3990), ...monthly('Netflix', [3990, 3990, 3990])];
    expect(findSubscriptions(rows, TODAY)).toMatchObject([{ yearly: false }]);
  });

  it('finds what is charged once a year, with the raise', () => {
    const rows = [
      charge('2025-03-10', 'Antivírus', 9900),
      charge('2026-03-12', 'Antivírus', 11900),
    ];
    expect(findSubscriptions(rows, TODAY)).toMatchObject([
      { name: 'Antivírus', yearly: true, next_on: '2027-03-12', raise: { from_cents: 9900 } },
    ]);
    // Um ano e pouco sem cobrar: acabou.
    expect(findSubscriptions(rows, '2027-04-01')).toEqual([]);
  });

  it('one charge is enough only when the name says it is yearly', () => {
    const found = findSubscriptions([charge('2026-05-10', 'Plano anual Alura', 90000)], TODAY);
    expect(found).toMatchObject([{ yearly: true, next_on: '2027-05-10' }]);
    expect(findSubscriptions([charge('2026-05-10', 'Loja', 90000)], TODAY)).toEqual([]);
  });

  it('two purchases a year apart with other ones in between are not yearly', () => {
    const rows = ['2025-05-10', '2025-09-20', '2026-05-12'].map((d) => charge(d, 'Loja', 20000));
    expect(findSubscriptions(rows, TODAY)).toEqual([]);
  });

  it('forgets what stopped being charged', () => {
    expect(findSubscriptions(monthly('Netflix', [3990, 3990, 3990]), '2027-04-01')).toEqual([]);
  });

  it('a double charge does not hide the subscription', () => {
    const rows = [...monthly('Netflix', [3990, 3990]), charge('2026-12-06', 'Netflix', 3990)];
    expect(findSubscriptions(rows, TODAY)).toHaveLength(1);
  });

  it('charges on the last day of the month stay monthly', () => {
    const rows = ['2026-10-31', '2026-11-30', '2026-12-31'].map((d) => charge(d, 'Academia', 9900));
    expect(findSubscriptions(rows, '2026-12-31')[0]).toMatchObject({
      due_day: 31,
      next_on: '2027-01-31',
    });
  });
});

describe('findDoubleCharges', () => {
  it('finds a subscription charged twice within days', () => {
    const rows = [...monthly('Netflix', [3990, 3990]), charge('2026-12-08', 'Netflix', 3990)];
    expect(findDoubleCharges(rows, TODAY)).toMatchObject([
      { name: 'Netflix', amount_cents: 3990, dates: ['2026-12-05', '2026-12-08'] },
    ]);
  });

  it('finds the same purchase twice on the same day, but not small ones', () => {
    const twice = (text: string, cents: number) => [
      charge('2026-12-10', text, cents),
      charge('2026-12-10', text, cents),
    ];
    expect(findDoubleCharges(twice('Loja', 15000), TODAY)).toHaveLength(1);
    expect(findDoubleCharges(twice('Ônibus', 520), TODAY)).toEqual([]);
  });

  it('forgets old ones', () => {
    const rows = [charge('2026-06-10', 'Loja', 15000), charge('2026-06-10', 'Loja', 15000)];
    expect(findDoubleCharges(rows, TODAY)).toEqual([]);
  });
});

describe('isSameBill', () => {
  it('matches by whole words, not by a piece of them', () => {
    expect(isSameBill('Netflix Premium', 'netflix')).toBe(true);
    expect(isSameBill('YouTube Premium', 'google youtube')).toBe(false);
    expect(isSameBill('YouTube', 'google youtube')).toBe(true);
    expect(isSameBill('Claro', 'claroscuro')).toBe(false);
    expect(isSameBill('', 'netflix')).toBe(false);
  });
});

const bill = (name: string, amount_cents: number, more: Partial<Bill> = {}): Bill => ({
  name,
  start_month: '2026-11-01',
  end_month: null,
  every_months: null,
  every_weeks: null,
  first_day: null,
  amounts: [{ effective_month: '2026-11-01', amount_cents, installments: null }],
  ...more,
});

describe('isFixed', () => {
  const netflix = { name: 'Netflix', amount_cents: 4490, last_on: '2026-12-05' };
  it('knows a bill that is already there, even with an old price', () => {
    expect(isFixed(netflix, [bill('Netflix família', 3990)])).toBe(true);
    // Criado a partir do mês que vem.
    expect(isFixed(netflix, [bill('Netflix', 4490, { start_month: '2027-01-01' })])).toBe(true);
  });
  it('another price or an ended bill is not the same', () => {
    expect(isFixed(netflix, [bill('Netflix', 120000)])).toBe(false);
    expect(isFixed(netflix, [bill('Netflix', 4490, { end_month: '2026-11-01' })])).toBe(false);
  });
});

describe('findFixedRows', () => {
  const row = (occurred_on: string, description: string, amount_cents: number) => ({
    kind: 'expense',
    occurred_on,
    description,
    amount_cents,
  });
  it('marks one row per month, the closest one, from the start of the bill', () => {
    const rows = [
      row('2026-10-05', 'Netflix', 3990),
      row('2026-11-05', 'PAG*NETFLIX', 4490),
      row('2026-11-06', 'Netflix', 3990),
      row('2026-12-05', 'Netflix', 4490),
    ];
    expect([...findFixedRows(rows, [bill('Netflix', 3990)])]).toEqual([2, 3]);
  });
  it('a yearly bill only counts in its months', () => {
    const ipva = bill('IPVA', 20000, {
      start_month: '2026-01-01',
      every_months: 12,
      amounts: [
        { effective_month: '2026-01-01', amount_cents: 20000, installments: 2 },
        { effective_month: '2027-01-01', amount_cents: 21000, installments: 1 },
      ],
    });
    const rows = ['2026-02-10', '2026-03-10', '2027-01-10', '2027-02-10'].map((on) =>
      row(on, 'IPVA', 20000),
    );
    expect([...findFixedRows(rows, [ipva])]).toEqual([0, 2]);
  });
  it('a weekly bill counts as many rows as visits in the month', () => {
    const cleaner = bill('Diarista', 15000, { every_weeks: 1, first_day: '2026-11-24' });
    // Novembro tem uma terça a partir do dia 24; dezembro, cinco.
    const rows = ['2026-11-24', '2026-11-25', '2026-12-01', '2026-12-08', '2026-12-15'].map((on) =>
      row(on, 'Pix Diarista', 15000),
    );
    expect([...findFixedRows(rows, [cleaner])]).toEqual([0, 2, 3, 4]);
  });
  it('a ride is not the subscription of the same company', () => {
    expect(findFixedRows([row('2026-12-05', 'Uber', 1850)], [bill('Uber One', 1990)]).size).toBe(0);
  });
  it('income is never a fixed expense', () => {
    const income = { ...row('2026-12-05', 'Netflix', 3990), kind: 'income' };
    expect(findFixedRows([income], [bill('Netflix', 3990)]).size).toBe(0);
  });
});
