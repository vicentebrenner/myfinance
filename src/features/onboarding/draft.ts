import type { IconName } from '../../components/Icon';
import { tr } from '../../lib/i18n';
import { centsToInput } from '../../lib/money';
import { amountSchema } from '../recurring/schema';
import { readSimulation } from '../landing/simulation';

export interface Choice {
  name: string;
  icon: IconName;
  color: string;
  /** Categoria padrão onde a conta fixa entra. */
  category?: string;
}

const HOUSING = tr('Moradia', 'Housing');
const BILLS_CATEGORY = tr('Contas', 'Bills');
const HEALTH = tr('Saúde', 'Health');

export const BILLS: Choice[] = [
  { name: tr('Aluguel', 'Rent'), icon: 'home', color: 'brown', category: HOUSING },
  { name: tr('Condomínio', 'HOA fee'), icon: 'landmark', color: 'gray', category: HOUSING },
  { name: tr('Luz', 'Electricity'), icon: 'bolt', color: 'yellow', category: BILLS_CATEGORY },
  { name: tr('Água', 'Water'), icon: 'drop', color: 'blue', category: BILLS_CATEGORY },
  { name: tr('Gás', 'Gas'), icon: 'flame', color: 'orange', category: BILLS_CATEGORY },
  { name: 'Internet', icon: 'wifi', color: 'indigo', category: BILLS_CATEGORY },
  { name: tr('Celular', 'Cell phone'), icon: 'phone', color: 'teal', category: BILLS_CATEGORY },
  {
    name: 'Streaming',
    icon: 'play',
    color: 'purple',
    category: tr('Assinaturas', 'Subscriptions'),
  },
  { name: tr('Academia', 'Gym'), icon: 'dumbbell', color: 'pink', category: HEALTH },
  {
    name: tr('Faculdade', 'College'),
    icon: 'book',
    color: 'green',
    category: tr('Educação', 'Education'),
  },
  { name: tr('Plano de saúde', 'Health insurance'), icon: 'heart', color: 'red', category: HEALTH },
];

export const SPENDING: Choice[] = [
  { name: tr('Mercado', 'Groceries'), icon: 'cart', color: 'green' },
  { name: tr('Lazer', 'Leisure'), icon: 'ticket', color: 'pink' },
  { name: tr('Transporte', 'Transport'), icon: 'car', color: 'teal' },
  { name: tr('Alimentação', 'Dining'), icon: 'food', color: 'orange' },
  { name: HEALTH, icon: 'heart', color: 'red' },
  { name: tr('Compras', 'Shopping'), icon: 'bag', color: 'indigo' },
  { name: tr('Roupas', 'Clothes'), icon: 'shirt', color: 'purple' },
];

/** Uma opção escolhida. O id nasce com ela: tentar salvar de novo não duplica. */
export interface Picked {
  id: string;
  name: string;
  amount: string;
}

export interface Draft {
  step: number;
  incomeId: string;
  income: string;
  bills: Picked[];
  spending: Picked[];
}

export const pick = (name: string, amount = ''): Picked => ({
  id: crypto.randomUUID(),
  name,
  amount,
});

/** Começa com os valores do simulador da página inicial, se a pessoa veio de lá. */
export function newDraft(): Draft {
  const from = readSimulation();
  return {
    step: 0,
    incomeId: crypto.randomUUID(),
    income: from?.income ? centsToInput(from.income) : '',
    bills: from?.fixed
      ? [pick(tr('Aluguel e contas', 'Rent and bills'), centsToInput(from.fixed))]
      : [],
    spending: from?.groceries ? [pick(SPENDING[0]!.name, centsToInput(from.groceries))] : [],
  };
}

/** Valor em centavos; vazio ou ainda incompleto conta como zero no resumo. */
export function cents(amount: string): number {
  const parsed = amountSchema(true).safeParse(amount);
  return parsed.success ? parsed.data : 0;
}

const total = (items: Picked[]) => items.reduce((sum, item) => sum + cents(item.amount), 0);

export function summary(draft: Draft) {
  const income = cents(draft.income);
  const bills = total(draft.bills);
  const spending = total(draft.spending);
  return { income, bills, spending, left: income - bills - spending };
}

/** Erros dos valores digitados, por id. Escolhido e sem valor também é erro. */
export function amountErrors(items: Picked[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const item of items) {
    const parsed = amountSchema(false).safeParse(item.amount);
    if (!parsed.success) errors[item.id] = parsed.error.issues[0]!.message;
  }
  return errors;
}
