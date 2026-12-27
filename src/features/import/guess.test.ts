import { describe, expect, it } from 'vitest';
import { categoryGuesser } from './guess';

const categories = [
  'Assinaturas',
  'Alimentação',
  'Transporte',
  'Mercado',
  'Saúde',
  'Lazer',
  'Compras',
  'Pets',
  'Roupas',
].map((name) => ({ id: name, name }));
const guess = categoryGuesser([], categories);

describe('categoryGuesser', () => {
  it.each([
    ['PAG*SPOTIFY BR', 'Assinaturas'],
    ['UBER *TRIP 1234', 'Transporte'],
    ['Uber Eats', 'Alimentação'],
    ['IFOOD.COM', 'Alimentação'],
    ['DROGARIA SÃO JOÃO', 'Saúde'],
    ['Supermercado Nacional', 'Mercado'],
    ['Pet Shop Amigo', 'Pets'],
    ['Compra no débito - LOJAS RENNER', 'Roupas'],
  ])('is sure about %s', (text, categoryId) =>
    expect(guess(text)).toEqual({ categoryId, sure: true }),
  );

  it.each([
    ['Padaria do Zé', 'Alimentação'],
    ['Google Play', 'Assinaturas'],
    ['Posto Avenida', 'Transporte'],
    // "Mercado Livre" não é mercado.
    ['Mercado Livre', 'Compras'],
    ['AMAZON BR', 'Compras'],
    ['Lojas Azul', 'Compras'],
    // Dois sinais diferentes no mesmo nome.
    ['Restaurante Cinema', 'Alimentação'],
  ])('asks to confirm %s', (text, categoryId) => {
    const found = guess(text);
    expect(found?.sure).toBe(false);
    if (text !== 'Restaurante Cinema') expect(found?.categoryId).toBe(categoryId);
  });

  it.each(['João da Silva', 'Timbauva', '', null])('does not guess %s', (text) =>
    expect(guess(text)).toBeNull(),
  );

  it('what the person did before wins', () => {
    const mine = categoryGuesser(
      [
        { text: 'Netflix', category_id: 'Lazer' },
        { text: 'João da Silva', category_id: 'Mercado' },
      ],
      categories,
    );
    expect(mine('NETFLIX.COM')).toEqual({ categoryId: 'Lazer', sure: true });
    expect(mine('Joao da Silva 12')).toEqual({ categoryId: 'Mercado', sure: true });
  });

  it('asks when the same name was in two categories, with the most used first', () => {
    const mine = categoryGuesser(
      ['Lazer', 'Mercado', 'Mercado'].map((category_id) => ({ text: 'Loja X', category_id })),
      categories,
    );
    expect(mine('Loja X')).toEqual({ categoryId: 'Mercado', sure: false });
  });

  it('never picks a category the account does not have', () => {
    const mine = categoryGuesser([{ text: 'Netflix', category_id: 'arquivada' }], []);
    expect(mine('Netflix')).toBeNull();
  });
});
