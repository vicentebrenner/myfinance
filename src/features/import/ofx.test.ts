import { describe, expect, it } from 'vitest';
import { detect, type Transactions } from './detect';
import { buildRows, findDuplicates } from './mapping';
import { isOfx, parseOfx } from './ofx';

const trn = (type: string, date: string, amount: string, id: string, memo: string, name = '') =>
  `<STMTTRN>\n<TRNTYPE>${type}\n<DTPOSTED>${date}100000[-3:BRT]\n<TRNAMT>${amount}\n<FITID>${id}\n${name && `<NAME>${name}\n`}<MEMO>${memo}\n</STMTTRN>`;
const bank = (...items: string[]) =>
  `OFXHEADER:100\nDATA:OFXSGML\n\n<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>\n${items.join('\n')}\n</BANKTRANLIST><LEDGERBAL><BALAMT>10.00</LEDGERBAL></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;
const card = (...items: string[]) =>
  `<OFX><CREDITCARDMSGSRSV1><CCSTMTRS><BANKTRANLIST>${items.join('')}</BANKTRANLIST></CCSTMTRS></CREDITCARDMSGSRSV1></OFX>`;

function read(text: string) {
  const found = detect([parseOfx(text)]) as Transactions;
  return { ...buildRows(found.tables, found.mapping), cardBill: found.cardBill };
}

describe('parseOfx', () => {
  it('reads a statement without closing tags', () => {
    const { good, bad, unsureSign, cardBill } = read(
      bank(
        trn('CREDIT', '20251205', '2500.00', 'a1', 'Transferência recebida'),
        trn('CREDIT', '20251206', '10.00', 'a2', 'Pix recebido'),
        trn('DEBIT', '20251207', '-1234,56', 'a3', 'Compra Pão &amp; Cia', 'Compra'),
      ),
    );
    expect(bad).toEqual([]);
    expect(unsureSign).toBe(false);
    expect(cardBill).toBe(false);
    expect(good.map((r) => [r.occurred_on, r.kind, r.amount_cents, r.description])).toEqual([
      ['2025-12-05', 'income', 250000, 'Transferência recebida'],
      ['2025-12-06', 'income', 1000, 'Pix recebido'],
      ['2025-12-07', 'expense', 123456, 'Compra Pão & Cia'],
    ]);
    expect(good[2]!.external_id).toBe('2025-12-07:-123456:a3');
  });

  it('reads the XML version, all in one line', () => {
    const { good } = read(
      '<?xml version="1.0"?><OFX><BANKTRANLIST><STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20251201</DTPOSTED><TRNAMT>-5.5</TRNAMT><FITID>x</FITID><NAME>Café</NAME></STMTTRN></BANKTRANLIST></OFX>',
    );
    expect(good).toMatchObject([
      { occurred_on: '2025-12-01', kind: 'expense', amount_cents: 550, description: 'Café' },
    ]);
  });

  it('uses the type when no amount has a sign', () => {
    const { good } = read(
      bank(
        trn('DEBIT', '20251201', '10.00', '1', 'Mercado'),
        trn('CREDIT', '20251202', '20.00', '2', 'Pix'),
      ),
    );
    expect(good.map((r) => r.kind)).toEqual(['expense', 'income']);
  });

  it.each([1, -1])('knows a card bill with purchases of sign %d', (sign) => {
    const { good, cardBill } = read(
      card(
        trn('DEBIT', '20251201', String(sign * 10), '1', 'Mercado'),
        trn('DEBIT', '20251202', String(sign * 20), '2', 'Farmácia'),
        trn('CREDIT', '20251203', String(sign * -30), '3', 'Pagamento recebido'),
      ),
    );
    expect(cardBill).toBe(true);
    expect(good.map((r) => r.kind)).toEqual(['expense', 'expense', 'income']);
  });

  it('ignores a code the bank repeats in the same file', () => {
    const { good } = read(
      bank(
        trn('DEBIT', '20251201', '-10', '0', 'Mercado'),
        trn('DEBIT', '20251202', '-20', '0', 'Padaria'),
      ),
    );
    expect(good.map((r) => r.external_id)).toEqual([null, null]);
  });

  it('tells OFX from other text', () => {
    expect(isOfx(bank())).toBe(true);
    expect(isOfx('Data;Valor\n01/12/2025;10')).toBe(false);
  });
});

describe('findDuplicates with the bank code', () => {
  const row = (description: string, external_id: string | null) => ({
    occurred_on: '2025-12-01',
    kind: 'expense',
    amount_cents: 1000,
    description,
    external_id,
  });

  it('finds the row even after the description changed', () => {
    expect(findDuplicates([row('IFD*REST 123', 'a')], [row('Jantar', 'a')])).toEqual(new Set([0]));
  });

  it('does not use the same saved row twice', () => {
    expect(findDuplicates([row('Café', 'b'), row('Café', 'a')], [row('Café', 'a')])).toEqual(
      new Set([1]),
    );
  });

  it('still finds by text what was saved without a code', () => {
    expect(findDuplicates([row('Café', 'a')], [row('Café', null)])).toEqual(new Set([0]));
  });
});
