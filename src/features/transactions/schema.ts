import { z } from 'zod';
import { parseBRL } from '../../lib/money';
import { tr } from '../../lib/i18n';

const AMOUNT = tr(
  'Digite um valor entre R$ 0,01 e R$ 10.000.000,00.',
  'Enter an amount between R$0.01 and R$10,000,000.00.',
);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isRealDate(value: string) {
  if (!ISO_DATE.test(value)) return false;
  return new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

/** Formulário do Lançar → linha de `transactions` (sem id). */
export const transactionSchema = z
  .object({
    kind: z.enum(['expense', 'income']),
    amount: z.string().transform((text, ctx) => {
      const cents = parseBRL(text);
      if (cents === null) {
        ctx.addIssue({ code: 'custom', message: AMOUNT });
        return z.NEVER;
      }
      return cents;
    }),
    category_id: z.string().nullish(),
    occurred_on: z.string().refine(isRealDate, tr('Data inválida.', 'Invalid date.')),
    description: z
      .string()
      .trim()
      .max(140, tr('Use até 140 caracteres.', 'Use up to 140 characters.')),
  })
  .refine((v) => v.kind === 'income' || !!v.category_id, {
    message: tr('Escolha uma categoria.', 'Choose a category.'),
    path: ['category_id'],
  })
  .transform((v) => ({
    kind: v.kind,
    amount_cents: v.amount,
    category_id: v.kind === 'expense' ? v.category_id! : null,
    occurred_on: v.occurred_on,
    description: v.description || null,
  }));

export type TransactionInput = z.output<typeof transactionSchema>;
