import { authErrorMessage } from '../features/auth/authErrors';

// Sem rede, o PostgREST não lança: devolve `{ message: 'TypeError: Failed to fetch', code: '' }`.
const FETCH_FAILED = /^(TypeError|FetchError|AbortError): /;

const GONE = 'Este item foi apagado em outro lugar. Feche e atualize a lista.';

const BY_CODE: Record<string, string> = {
  '23505': 'Já existe uma categoria com esse nome.',
  P0002: GONE,
};

const DEMO_LIMIT: Record<string, string> = {
  transactions: 'Na demonstração dá para ter até 300 lançamentos. Crie sua conta para continuar.',
  recurring: 'Na demonstração dá para ter até 30 fixos e receitas. Crie sua conta para continuar.',
  categories: 'Na demonstração dá para ter até 30 categorias. Crie sua conta para continuar.',
  budgets: 'Na demonstração dá para ter até 200 tetos de orçamento. Crie sua conta para continuar.',
  payments: 'Na demonstração dá para marcar até 500 pagamentos. Crie sua conta para continuar.',
  amounts:
    'Na demonstração dá para fazer até 500 mudanças de valor. Crie sua conta para continuar.',
  goals: 'Na demonstração dá para ter até 10 caixinhas. Crie sua conta para continuar.',
  movements:
    'Na demonstração dá para fazer até 100 movimentações nas caixinhas. Crie sua conta para continuar.',
};

const BY_MESSAGE: Record<string, string> = {
  category_archived: 'Essa categoria está arquivada. Restaure em Mais › Categorias para usar.',
  goal_insufficient: 'A caixinha não tem esse saldo. Resgate até o valor guardado.',
  goal_negative: 'Apagar este depósito deixaria a caixinha com saldo negativo.',
  goal_archived: 'Esta caixinha está encerrada.',
  mfa_required: 'Entre de novo e digite o código do app autenticador.',
  closing_not_available: 'Só dá para fechar um mês depois que ele acabou.',
};

/** O update não achou a linha: ela foi apagada em outra aba ou outro aparelho. */
export class NotFoundError extends Error {
  constructor() {
    super('not_found');
  }
}

/** Traduz um erro do Supabase (dados ou Auth) ou da rede para uma mensagem em pt-BR. */
export function errorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const { code, message, details } = error as {
      code?: unknown;
      message?: unknown;
      details?: unknown;
    };
    if (error instanceof NotFoundError) return GONE;
    if (typeof message === 'string' && Object.hasOwn(BY_MESSAGE, message))
      return BY_MESSAGE[message]!;
    if (message === 'demo_limit' && typeof details === 'string' && details in DEMO_LIMIT)
      return DEMO_LIMIT[details]!;
    if (typeof message === 'string' && FETCH_FAILED.test(message))
      return 'Sem conexão. Tente de novo.';
    if (typeof code === 'string' && code in BY_CODE) return BY_CODE[code]!;
  }
  return authErrorMessage(error);
}
