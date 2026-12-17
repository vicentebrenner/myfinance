import { z } from 'zod';
import { monthInputToMonth } from '../../lib/dates';
import { parseBRL } from '../../lib/money';

const AMOUNT = 'Digite um valor entre R$ 0,01 e R$ 10.000.000,00.';
const AMOUNT_OR_ZERO = 'Digite um valor entre R$ 0,00 e R$ 10.000.000,00.';
const ZERO = /^0+(,0{1,2})?$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Valor digitado → centavos. Com `allowZero`, aceita "0" (ajuste "só este mês", como férias). */
export function amountSchema(allowZero: boolean) {
  return z.string().transform((text, ctx) => {
    if (allowZero && ZERO.test(text.replace(/R\$|\s/g, ''))) return 0;
    const cents = parseBRL(text);
    if (cents === null) {
      ctx.addIssue({ code: 'custom', message: allowZero ? AMOUNT_OR_ZERO : AMOUNT });
      return z.NEVER;
    }
    return cents;
  });
}

/** O texto do campo ainda é o valor do mês? Entende "0,00" como R$ 0 (mês de férias). */
export function sameAmount(text: string, cents: number) {
  const parsed = amountSchema(true).safeParse(text);
  return parsed.success && parsed.data === cents;
}

const dueDay = z
  .string()
  .trim()
  .refine((v) => v === '' || (/^\d{1,2}$/.test(v) && +v >= 1 && +v <= 31), 'Use um dia de 1 a 31.')
  .transform((v) => (v === '' ? undefined : Number(v)));

/** Formulário de cadastro → argumentos de `create_recurring_item` (sem `p_id`). */
export const recurringCreateSchema = z
  .object({
    kind: z.enum(['expense', 'income']),
    schedule: z.enum(['open_ended', 'fixed_term', 'installment']),
    name: z
      .string()
      .trim()
      .min(1, 'Use de 1 a 60 caracteres.')
      .max(60, 'Use de 1 a 60 caracteres.'),
    category_id: z.string().nullish(),
    amount: amountSchema(false),
    due_day: dueDay,
    start_month: z.string().regex(MONTH, 'Escolha o mês de início.'),
    end_month: z.string().default(''),
    installments: z.string().trim().default(''),
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'expense' && !v.category_id)
      ctx.addIssue({ code: 'custom', message: 'Escolha uma categoria.', path: ['category_id'] });
    if (v.schedule === 'installment') {
      if (v.kind === 'income')
        ctx.addIssue({
          code: 'custom',
          message: 'Receita não pode ser parcelada.',
          path: ['schedule'],
        });
      const n = Number(v.installments);
      if (!/^\d+$/.test(v.installments) || n < 2 || n > 120)
        ctx.addIssue({
          code: 'custom',
          message: 'Use de 2 a 120 parcelas.',
          path: ['installments'],
        });
    }
    if (v.schedule === 'fixed_term') {
      if (!MONTH.test(v.end_month))
        ctx.addIssue({ code: 'custom', message: 'Escolha o mês de fim.', path: ['end_month'] });
      else if (v.end_month < v.start_month)
        ctx.addIssue({
          code: 'custom',
          message: 'O fim não pode ser antes do início.',
          path: ['end_month'],
        });
    }
  })
  .transform((v) => ({
    p_kind: v.kind,
    p_schedule: v.schedule,
    p_name: v.name,
    p_amount_cents: v.amount,
    p_start_month: monthInputToMonth(v.start_month),
    ...(v.kind === 'expense' && { p_category_id: v.category_id! }),
    ...(v.due_day !== undefined && { p_due_day: v.due_day }),
    ...(v.schedule === 'fixed_term' && { p_end_month: monthInputToMonth(v.end_month) }),
    ...(v.schedule === 'installment' && { p_installments_total: Number(v.installments) }),
  }));

export type RecurringCreateArgs = z.output<typeof recurringCreateSchema>;
