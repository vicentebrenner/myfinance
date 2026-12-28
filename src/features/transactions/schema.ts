import { z } from 'zod';
import { tr } from '../../lib/i18n';
import { amountSchema } from '../recurring/schema';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isRealDate(value: string) {
  if (!ISO_DATE.test(value)) return false;
  return new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

/** Formulário do Lançar → linha de `transactions` (sem id). */
export const transactionSchema = z
  .object({
    kind: z.enum(['expense', 'income']),
    amount: amountSchema(false),
    category_id: z.string().nullish(),
    occurred_on: z.string().refine(isRealDate, tr('Data inválida.', 'Invalid date.')),
    description: z
      .string()
      .trim()
      .max(140, tr('Use até 140 caracteres.', 'Use up to 140 characters.')),
    warranty_until: z.string().default(''),
    card_id: z.string().default(''),
  })
  .refine((v) => v.kind === 'income' || !!v.category_id, {
    message: tr('Escolha uma categoria.', 'Choose a category.'),
    path: ['category_id'],
  })
  .refine(
    (v) => !v.warranty_until || (isRealDate(v.warranty_until) && v.warranty_until >= v.occurred_on),
    {
      message: tr(
        'A garantia precisa acabar depois da compra.',
        'The warranty must end after the purchase.',
      ),
      path: ['warranty_until'],
    },
  )
  .transform((v) => ({
    kind: v.kind,
    amount_cents: v.amount,
    category_id: v.kind === 'expense' ? v.category_id! : null,
    occurred_on: v.occurred_on,
    description: v.description || null,
    warranty_until: v.kind === 'expense' ? v.warranty_until || null : null,
    card_id: v.card_id || null,
  }));

export type TransactionInput = z.output<typeof transactionSchema>;
