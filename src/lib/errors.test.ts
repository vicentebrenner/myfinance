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

  it('anything else falls back to the generic message', () => {
    expect(errorMessage({ code: '42501' })).toBe('Algo deu errado. Tente de novo.');
  });
});
