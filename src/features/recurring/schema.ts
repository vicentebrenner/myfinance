import { z } from 'zod';
import { formatMoney, MAX_CENTS, parseMoney } from '../../lib/money';
import { tr } from '../../lib/i18n';

const range = (min: number) =>
  tr(
    `Digite um valor entre ${formatMoney(min)} e ${formatMoney(MAX_CENTS)}.`,
    `Enter an amount between ${formatMoney(min)} and ${formatMoney(MAX_CENTS)}.`,
  );
const ZERO = /^0+([.,]0{1,2})?$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])-01$/;

/** Valor digitado → centavos. Com `allowZero`, aceita "0" (ajuste "só este mês", como férias). */
export function amountSchema(allowZero: boolean) {
  return z.string().transform((text, ctx) => {
    if (allowZero && ZERO.test(text.trim())) return 0;
    const cents = parseMoney(text);
    if (cents === null) {
      ctx.addIssue({ code: 'custom', message: range(allowZero ? 0 : 1) });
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
  .refine(
    (v) => v === '' || (/^\d{1,2}$/.test(v) && +v >= 1 && +v <= 31),
    tr('Use um dia de 1 a 31.', 'Use a day from 1 to 31.'),
  )
  .transform((v) => (v === '' ? undefined : Number(v)));

const TIMES = tr('Use de 1 a 12 vezes.', 'Use 1 to 12 times.');
/** Em quantas vezes se paga uma conta anual. */
export const yearlyTimes = z
  .string()
  .trim()
  .refine((v) => /^\d{1,2}$/.test(v) && +v >= 1 && +v <= 12, TIMES)
  .transform(Number);

/** Formulário de cadastro → argumentos de `create_recurring_item` (sem `p_id`). */
export const recurringCreateSchema = z
  .object({
    kind: z.enum(['expense', 'income']),
    schedule: z.enum(['open_ended', 'fixed_term', 'installment', 'yearly', 'every']),
    name: z
      .string()
      .trim()
      .min(1, tr('Use de 1 a 60 caracteres.', 'Use 1 to 60 characters.'))
      .max(60, tr('Use de 1 a 60 caracteres.', 'Use 1 to 60 characters.')),
    category_id: z.string().nullish(),
    amount: amountSchema(false),
    due_day: dueDay,
    start_month: z.string().regex(MONTH, tr('Escolha o mês de início.', 'Choose the start month.')),
    end_month: z.string().default(''),
    installments: z.string().trim().default(''),
    every_months: z.string().default(''),
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'expense' && !v.category_id)
      ctx.addIssue({
        code: 'custom',
        message: tr('Escolha uma categoria.', 'Choose a category.'),
        path: ['category_id'],
      });
    if (v.schedule === 'installment') {
      if (v.kind === 'income')
        ctx.addIssue({
          code: 'custom',
          message: tr('Renda não pode ser parcelada.', "Income can't be split into installments."),
          path: ['schedule'],
        });
      const n = Number(v.installments);
      if (!/^\d+$/.test(v.installments) || n < 2 || n > 120)
        ctx.addIssue({
          code: 'custom',
          message: tr('Use de 2 a 120 parcelas.', 'Use 2 to 120 installments.'),
          path: ['installments'],
        });
    }
    if (v.schedule === 'yearly' && !yearlyTimes.safeParse(v.installments).success)
      ctx.addIssue({ code: 'custom', message: TIMES, path: ['installments'] });
    if (v.schedule === 'fixed_term') {
      if (!MONTH.test(v.end_month))
        ctx.addIssue({
          code: 'custom',
          message: tr('Escolha o mês de fim.', 'Choose the end month.'),
          path: ['end_month'],
        });
      else if (v.end_month < v.start_month)
        ctx.addIssue({
          code: 'custom',
          message: tr('O fim não pode ser antes do início.', "The end can't be before the start."),
          path: ['end_month'],
        });
    }
  })
  .transform((v) => ({
    p_kind: v.kind,
    p_schedule: v.schedule === 'yearly' || v.schedule === 'every' ? ('cycle' as const) : v.schedule,
    p_name: v.name,
    p_amount_cents: v.amount,
    p_start_month: v.start_month,
    ...(v.kind === 'expense' && { p_category_id: v.category_id! }),
    ...(v.due_day !== undefined && { p_due_day: v.due_day }),
    ...(v.schedule === 'fixed_term' && { p_end_month: v.end_month }),
    ...(v.schedule === 'installment' && { p_installments_total: Number(v.installments) }),
    ...(v.schedule === 'yearly' && {
      p_every_months: 12,
      p_installments_total: Number(v.installments),
    }),
    ...(v.schedule === 'every' && {
      p_every_months: Number(v.every_months),
      p_installments_total: 1,
    }),
  }));

export type RecurringCreateArgs = z.output<typeof recurringCreateSchema>;
