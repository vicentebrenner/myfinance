import { z } from 'zod';
import { monthInputToMonth } from '../../lib/dates';
import { amountSchema } from '../recurring/schema';
import { isRealDate } from '../transactions/schema';
import { tr } from '../../lib/i18n';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Formulário da caixinha → colunas de `savings_goals` (sem id). */
export const goalSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, tr('Dê um nome.', 'Give it a name.'))
      .max(40, tr('Use até 40 caracteres.', 'Use up to 40 characters.')),
    target: amountSchema(false),
    deadline: z
      .string()
      .default('')
      .refine(
        (v) => v === '' || MONTH.test(v),
        tr('Escolha um mês ou deixe em branco.', 'Choose a month or leave it blank.'),
      ),
  })
  .transform((v) => ({
    name: v.name,
    target_cents: v.target,
    deadline_month: v.deadline === '' ? null : monthInputToMonth(v.deadline),
  }));

export const movementSchema = z.object({
  amount: amountSchema(false),
  occurred_on: z.string().refine(isRealDate, tr('Data inválida.', 'Invalid date.')),
});
