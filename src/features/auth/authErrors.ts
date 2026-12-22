import { tr } from '../../lib/i18n';

export const OFFLINE = tr('Sem conexão. Tente de novo.', 'No connection. Try again.');
const RATE_LIMIT = tr(
  'Muitas tentativas. Espere um pouco e tente de novo.',
  'Too many attempts. Wait a moment and try again.',
);
const EXISTS = tr(
  'Já existe uma conta com esse e-mail.',
  'There is already an account with this email.',
);

const BY_CODE: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: tr('E-mail ou senha incorretos.', 'Wrong email or password.'),
  EMAIL_NOT_VERIFIED: tr('Confirme seu e-mail para entrar.', 'Confirm your email to sign in.'),
  USER_ALREADY_EXISTS: EXISTS,
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: EXISTS,
  PASSWORD_TOO_SHORT: tr(
    'Senha fraca: use 8 caracteres ou mais, com letras e números.',
    'Weak password: use 8 or more characters, with letters and numbers.',
  ),
  INVALID_PASSWORD: tr('Senha atual incorreta.', 'Wrong current password.'),
  RATE_LIMIT,
};

export function authErrorMessage(error: unknown): string {
  if (error instanceof TypeError) return OFFLINE;
  if (typeof error === 'object' && error !== null) {
    const { code } = error as { code?: unknown };
    if (typeof code === 'string' && code in BY_CODE) return BY_CODE[code]!;
  }
  return tr('Algo deu errado. Tente de novo.', 'Something went wrong. Try again.');
}
