import { describe, expect, it } from 'vitest';
import { errorMessage } from './errors';

describe('errorMessage', () => {
  it('network failures say there is no connection', () => {
    expect(errorMessage(new TypeError('Failed to fetch'))).toBe('Sem conexão. Tente de novo.');
    expect(errorMessage({ name: 'AuthRetryableFetchError' })).toBe('Sem conexão. Tente de novo.');
    // Sem rede, o PostgREST devolve um erro com o nome do erro de fetch na mensagem e code vazio.
    expect(errorMessage({ message: 'TypeError: Failed to fetch', code: '' })).toBe(
      'Sem conexão. Tente de novo.',
    );
    expect(errorMessage({ message: 'FetchError: network down', code: '' })).toBe(
      'Sem conexão. Tente de novo.',
    );
  });

  it('a duplicated active category name has its own message', () => {
    expect(errorMessage({ code: '23505', message: 'duplicate key' })).toBe(
      'Já existe uma categoria com esse nome.',
    );
  });

  it('an archived category cannot get a budget', () => {
    expect(errorMessage({ code: '22023', message: 'category_archived' })).toBe(
      'Essa categoria está arquivada. Restaure em Configurações › Categorias para usar.',
    );
  });

  it('an account has a size limit', () => {
    expect(errorMessage({ code: 'P0001', message: 'account_limit', details: 'transactions' })).toBe(
      'Sua conta chegou ao limite de registros. Apague alguns para continuar.',
    );
  });

  it('a goal never goes negative', () => {
    expect(errorMessage({ code: 'P0001', message: 'goal_insufficient' })).toBe(
      'A caixinha não tem esse saldo. Resgate até o valor guardado.',
    );
    expect(errorMessage({ code: 'P0001', message: 'demo_limit', details: 'goals' })).toMatch(
      /até 10 caixinhas/,
    );
  });

  it('demo limits explain the limit and point to sign up', () => {
    expect(errorMessage({ code: 'P0001', message: 'demo_limit', details: 'transactions' })).toBe(
      'Na demonstração dá para ter até 300 lançamentos. Crie sua conta para continuar.',
    );
    expect(errorMessage({ code: 'P0001', message: 'demo_limit', details: 'recurring' })).toBe(
      'Na demonstração dá para ter até 30 fixos e rendas. Crie sua conta para continuar.',
    );
    expect(errorMessage({ code: 'P0001', message: 'demo_limit', details: 'categories' })).toBe(
      'Na demonstração dá para ter até 30 categorias. Crie sua conta para continuar.',
    );
    expect(errorMessage({ code: 'P0001', message: 'demo_limit', details: 'budgets' })).toBe(
      'Na demonstração dá para ter até 200 limites de orçamento. Crie sua conta para continuar.',
    );
    expect(errorMessage({ code: 'P0001', message: 'demo_limit', details: 'payments' })).toBe(
      'Na demonstração dá para marcar até 500 pagamentos. Crie sua conta para continuar.',
    );
    expect(errorMessage({ code: 'P0001', message: 'demo_limit', details: 'amounts' })).toBe(
      'Na demonstração dá para fazer até 500 mudanças de valor. Crie sua conta para continuar.',
    );
  });

  it('anything else falls back to the generic message', () => {
    expect(errorMessage({ code: '42501' })).toBe('Algo deu errado. Tente de novo.');
  });
});
