import { describe, expect, it } from 'vitest';
import { authErrorMessage } from './authErrors';

describe('authErrorMessage', () => {
  it.each([
    ['invalid_credentials', 'E-mail ou senha incorretos.'],
    ['email_not_confirmed', 'Confirme seu e-mail para entrar.'],
    ['user_already_exists', 'Já existe uma conta com esse e-mail.'],
    ['weak_password', 'Senha fraca: use 8 caracteres ou mais, com letras e números.'],
    ['over_email_send_rate_limit', 'Muitas tentativas. Espere um pouco e tente de novo.'],
    ['over_request_rate_limit', 'Muitas tentativas. Espere um pouco e tente de novo.'],
    ['captcha_failed', 'Não foi possível verificar que você é humano. Tente de novo.'],
    ['otp_expired', 'Este link expirou ou já foi usado.'],
    [
      'anonymous_provider_disabled',
      'A demonstração está desligada agora. Tente mais tarde ou crie uma conta.',
    ],
  ])('maps %s', (code, message) => {
    expect(authErrorMessage({ code, message: 'x' })).toBe(message);
  });

  it('treats a network failure as offline', () => {
    expect(authErrorMessage(new TypeError('Failed to fetch'))).toBe('Sem conexão. Tente de novo.');
    expect(authErrorMessage({ name: 'AuthRetryableFetchError', message: 'x' })).toBe(
      'Sem conexão. Tente de novo.',
    );
  });

  it('falls back to a generic message', () => {
    expect(authErrorMessage({ code: 'unexpected', message: 'boom' })).toBe(
      'Algo deu errado. Tente de novo.',
    );
    expect(authErrorMessage(null)).toBe('Algo deu errado. Tente de novo.');
  });
});
