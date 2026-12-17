import { describe, expect, it } from 'vitest';
import { newPasswordSchema, signInSchema, signUpSchema } from './schemas';

const valid = {
  displayName: 'Ana',
  email: 'ana@exemplo.com',
  password: 'abc12345',
  confirmPassword: 'abc12345',
  acceptTerms: true,
};

function firstError(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0]?.message;
}

describe('signUpSchema', () => {
  it('accepts letters and digits with 8+ chars', () => {
    expect(signUpSchema.safeParse(valid).success).toBe(true);
  });

  it.each(['abcdefgh', '12345678', 'abc1234'])('rejects weak password %s', (password) => {
    const r = signUpSchema.safeParse({ ...valid, password, confirmPassword: password });
    expect(firstError(r)).toBe('Use 8 caracteres ou mais, com letras e números.');
  });

  it('rejects a different confirmation', () => {
    const r = signUpSchema.safeParse({ ...valid, confirmPassword: 'abc12346' });
    expect(firstError(r)).toBe('As senhas não são iguais.');
  });

  it('requires accepting the terms', () => {
    const r = signUpSchema.safeParse({ ...valid, acceptTerms: false });
    expect(firstError(r)).toBe('Aceite os Termos de Uso para continuar.');
  });

  it('rejects an empty or too long name', () => {
    expect(signUpSchema.safeParse({ ...valid, displayName: '  ' }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...valid, displayName: 'a'.repeat(61) }).success).toBe(false);
  });
});

describe('signInSchema and newPasswordSchema', () => {
  it('rejects an invalid e-mail', () => {
    const r = signInSchema.safeParse({ email: 'ana', password: 'x' });
    expect(firstError(r)).toBe('Digite um e-mail válido.');
  });

  it('checks the new password rules', () => {
    const r = newPasswordSchema.safeParse({ password: 'abcdefgh', confirmPassword: 'abcdefgh' });
    expect(r.success).toBe(false);
  });
});
