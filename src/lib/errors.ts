import { authErrorMessage, OFFLINE } from '../features/auth/authErrors';
import { tr } from './i18n';

// Sem rede, o cliente do banco não lança: devolve `{ message: 'TypeError: Failed to fetch', code: '' }`.
const FETCH_FAILED = /^(TypeError|FetchError|AbortError): /;

const GONE = tr(
  'Este item foi apagado em outro lugar. Feche e atualize a lista.',
  'This item was deleted somewhere else. Close and refresh the list.',
);

const BY_CODE: Record<string, string> = {
  '23505': tr(
    'Já existe uma categoria com esse nome.',
    'There is already a category with this name.',
  ),
  P0002: GONE,
};

const DEMO_LIMIT: Record<string, string> = {
  transactions: tr(
    'Na demonstração dá para ter até 300 lançamentos. Crie sua conta para continuar.',
    'The demo allows up to 300 transactions. Create your account to continue.',
  ),
  recurring: tr(
    'Na demonstração dá para ter até 30 fixos e rendas. Crie sua conta para continuar.',
    'The demo allows up to 30 fixed expenses and income items. Create your account to continue.',
  ),
  categories: tr(
    'Na demonstração dá para ter até 30 categorias. Crie sua conta para continuar.',
    'The demo allows up to 30 categories. Create your account to continue.',
  ),
  budgets: tr(
    'Na demonstração dá para ter até 200 limites de orçamento. Crie sua conta para continuar.',
    'The demo allows up to 200 budget limits. Create your account to continue.',
  ),
  payments: tr(
    'Na demonstração dá para marcar até 500 pagamentos. Crie sua conta para continuar.',
    'The demo allows up to 500 marked payments. Create your account to continue.',
  ),
  amounts: tr(
    'Na demonstração dá para fazer até 500 mudanças de valor. Crie sua conta para continuar.',
    'The demo allows up to 500 amount changes. Create your account to continue.',
  ),
  goals: tr(
    'Na demonstração dá para ter até 10 caixinhas. Crie sua conta para continuar.',
    'The demo allows up to 10 goals. Create your account to continue.',
  ),
  movements: tr(
    'Na demonstração dá para fazer até 100 movimentações nas caixinhas. Crie sua conta para continuar.',
    'The demo allows up to 100 goal movements. Create your account to continue.',
  ),
};

const BY_MESSAGE: Record<string, string> = {
  category_archived: tr(
    'Essa categoria está arquivada. Restaure em Configurações › Categorias para usar.',
    'This category is archived. Restore it in Settings › Categories to use it.',
  ),
  goal_insufficient: tr(
    'A caixinha não tem esse saldo. Resgate até o valor guardado.',
    "The goal doesn't have that balance. Withdraw up to the amount saved.",
  ),
  goal_negative: tr(
    'Essa mudança deixaria a caixinha com saldo negativo.',
    'This change would leave the goal with a negative balance.',
  ),
  goal_archived: tr('Esta caixinha está encerrada.', 'This goal is closed.'),
  account_limit: tr(
    'Sua conta chegou ao limite de registros. Apague alguns para continuar.',
    'Your account reached the record limit. Delete some to continue.',
  ),
  paid_installments: tr(
    'Já tem parcela paga depois desse número. Desmarque o pagamento antes de diminuir.',
    'A later installment is already marked as paid. Unmark it before lowering the number.',
  ),
  invalid_backup: tr(
    'Este arquivo de backup está com problema. Nada foi alterado na sua conta.',
    'This backup file has a problem. Nothing changed in your account.',
  ),
  demo_busy: tr(
    'Muita gente abriu a demonstração agora. Tente de novo em um minuto.',
    'Many people opened the demo just now. Try again in a minute.',
  ),
  closing_not_available: tr(
    'Só dá para fechar um mês depois que ele acabou.',
    'A month can only be closed after it ends.',
  ),
};

/** O update não achou a linha: ela foi apagada em outra aba ou outro aparelho. */
export class NotFoundError extends Error {
  constructor() {
    super('not_found');
  }
}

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
    if (typeof message === 'string' && FETCH_FAILED.test(message)) return OFFLINE;
    if (typeof code === 'string' && code in BY_CODE) return BY_CODE[code]!;
  }
  return authErrorMessage(error);
}
