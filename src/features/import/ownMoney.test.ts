import { describe, expect, it } from 'vitest';
import { ownMoney } from './ownMoney';

describe('ownMoney', () => {
  it.each([
    'Pagamento de fatura',
    'PAGTO FATURA CARTAO NUBANK',
    'Pagamento cartão de crédito',
    'Pagamento da fatura - Cartão Nubank',
  ])('%s is a card bill payment', (text) => expect(ownMoney(text, false)).toBe('bill'));

  it.each([
    'Aplicação RDB',
    'Resgate RDB',
    'APLICACAO CDB 123',
    'Dinheiro guardado',
    'Resgate poupança',
  ])('%s is money moved to or from savings', (text) =>
    expect(ownMoney(text, false)).toBe('savings'),
  );

  it.each([
    'Pagamento de fatura Vivo',
    'Pagamento de boleto - Condomínio',
    'Transferência enviada pelo Pix - Ana - •••.000',
    'Rendimento poupança',
    'Curso de aplicação web',
    'Pagamento',
    '',
    null,
  ])('%s is kept', (text) => expect(ownMoney(text, false)).toBeNull());

  it('a received payment is only the bill being paid when the file is a card bill', () => {
    expect(ownMoney('Pagamento recebido', true)).toBe('bill');
    expect(ownMoney('Pagamento recebido', false)).toBeNull();
  });
});
