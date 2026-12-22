import { describe, expect, it } from 'vitest';
import { authErrorMessage } from './authErrors';

describe('authErrorMessage', () => {
  it.each([
    ['INVALID_EMAIL_OR_PASSWORD', 'E-mail ou senha incorretos.'],
    ['EMAIL_NOT_VERIFIED', 'Confirme seu e-mail para entrar.'],
    ['USER_ALREADY_EXISTS', 'Já existe uma conta com esse e-mail.'],
    ['PASSWORD_TOO_SHORT', 'Senha fraca: use 8 caracteres ou mais, com letras e números.'],
    ['INVALID_PASSWORD', 'Senha atual incorreta.'],
    ['RATE_LIMIT', 'Muitas tentativas. Espere um pouco e tente de novo.'],
  ])('maps %s', (code, message) => {
    expect(authErrorMessage({ code, message: 'x' })).toBe(message);
  });

  it('treats a network failure as offline', () => {
    expect(authErrorMessage(new TypeError('Failed to fetch'))).toBe('Sem conexão. Tente de novo.');
  });

  it('falls back to a generic message', () => {
    expect(authErrorMessage({ code: 'unexpected', message: 'boom' })).toBe(
      'Algo deu errado. Tente de novo.',
    );
    expect(authErrorMessage(null)).toBe('Algo deu errado. Tente de novo.');
  });
});
