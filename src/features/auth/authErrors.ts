import { tr } from '../../lib/i18n';

const OFFLINE = tr('Sem conexão. Tente de novo.', 'No connection. Try again.');
const RATE_LIMIT = tr(
  'Muitas tentativas. Espere um pouco e tente de novo.',
  'Too many attempts. Wait a moment and try again.',
);
const WRONG_CODE = tr(
  'Código incorreto. Digite o código que aparece agora no app autenticador.',
  'Wrong code. Type the code showing now in your authenticator app.',
);

/** O Turnstile ainda não respondeu. */
export const CAPTCHA_WAIT = tr(
  'Aguarde a verificação de segurança terminar.',
  'Wait for the security check to finish.',
);
const WRONG_PASSWORD = tr('Senha atual incorreta.', 'Wrong current password.');

const BY_CODE: Record<string, string> = {
  invalid_credentials: tr('E-mail ou senha incorretos.', 'Wrong email or password.'),
  email_not_confirmed: tr('Confirme seu e-mail para entrar.', 'Confirm your email to sign in.'),
  user_already_exists: tr(
    'Já existe uma conta com esse e-mail.',
    'There is already an account with this email.',
  ),
  email_exists: tr(
    'Já existe uma conta com esse e-mail.',
    'There is already an account with this email.',
  ),
  weak_password: tr(
    'Senha fraca: use 8 caracteres ou mais, com letras e números.',
    'Weak password: use 8 or more characters, with letters and numbers.',
  ),
  same_password: tr(
    'A nova senha precisa ser diferente da atual.',
    'The new password must be different from the current one.',
  ),
  current_password_required: WRONG_PASSWORD,
  current_password_invalid: WRONG_PASSWORD,
  over_email_send_rate_limit: RATE_LIMIT,
  over_request_rate_limit: RATE_LIMIT,
  captcha_failed: tr(
    'Não foi possível verificar que você é humano. Tente de novo.',
    "We couldn't verify that you are human. Try again.",
  ),
  otp_expired: tr(
    'Este link expirou ou já foi usado.',
    'This link has expired or was already used.',
  ),
  mfa_verification_failed: WRONG_CODE,
  mfa_verification_rejected: WRONG_CODE,
  mfa_challenge_expired: tr(
    'O código expirou. Digite o código novo.',
    'The code has expired. Type the new code.',
  ),
  insufficient_aal: tr(
    'Entre de novo e digite o código do app autenticador.',
    'Sign in again and type the code from your authenticator app.',
  ),
  anonymous_provider_disabled: tr(
    'A demonstração está desligada agora. Tente mais tarde ou crie uma conta.',
    'The demo is off right now. Try again later or create an account.',
  ),
};

/** Traduz um erro do Supabase Auth (ou da rede) para uma mensagem no idioma atual. */
export function authErrorMessage(error: unknown): string {
  if (error instanceof TypeError) return OFFLINE;
  if (typeof error === 'object' && error !== null) {
    const { code, name } = error as { code?: unknown; name?: unknown };
    if (name === 'AuthRetryableFetchError') return OFFLINE;
    if (typeof code === 'string' && code in BY_CODE) return BY_CODE[code]!;
  }
  return tr('Algo deu errado. Tente de novo.', 'Something went wrong. Try again.');
}
