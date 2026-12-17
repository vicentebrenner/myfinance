import { authErrorMessage } from '../features/auth/authErrors';

const BY_CODE: Record<string, string> = {
  '23505': 'Já existe uma categoria com esse nome.',
};

/** Traduz um erro do Supabase (dados ou Auth) ou da rede para uma mensagem em pt-BR. */
export function errorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const { code } = error as { code?: unknown };
    if (typeof code === 'string' && code in BY_CODE) return BY_CODE[code]!;
  }
  return authErrorMessage(error);
}
