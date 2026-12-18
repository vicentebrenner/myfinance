const OFFLINE = 'Sem conexão. Tente de novo.';
const RATE_LIMIT = 'Muitas tentativas. Espere um pouco e tente de novo.';
const WRONG_CODE = 'Código incorreto. Digite o código que aparece agora no app autenticador.';

const BY_CODE: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail para entrar.',
  user_already_exists: 'Já existe uma conta com esse e-mail.',
  email_exists: 'Já existe uma conta com esse e-mail.',
  weak_password: 'Senha fraca: use 8 caracteres ou mais, com letras e números.',
  over_email_send_rate_limit: RATE_LIMIT,
  over_request_rate_limit: RATE_LIMIT,
  captcha_failed: 'Não foi possível verificar que você é humano. Tente de novo.',
  otp_expired: 'Este link expirou ou já foi usado.',
  mfa_verification_failed: WRONG_CODE,
  mfa_verification_rejected: WRONG_CODE,
  mfa_challenge_expired: 'O código expirou. Digite o código novo.',
  insufficient_aal: 'Entre de novo e digite o código do app autenticador.',
  anonymous_provider_disabled:
    'A demonstração está desligada agora. Tente mais tarde ou crie uma conta.',
};

/** Traduz um erro do Supabase Auth (ou da rede) para uma mensagem em pt-BR. */
export function authErrorMessage(error: unknown): string {
  if (error instanceof TypeError) return OFFLINE;
  if (typeof error === 'object' && error !== null) {
    const { code, name } = error as { code?: unknown; name?: unknown };
    if (name === 'AuthRetryableFetchError') return OFFLINE;
    if (typeof code === 'string' && code in BY_CODE) return BY_CODE[code]!;
  }
  return 'Algo deu errado. Tente de novo.';
}
