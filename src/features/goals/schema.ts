import { z } from 'zod';
import { monthInputToMonth } from '../../lib/dates';
import { amountSchema } from '../recurring/schema';
import { isRealDate } from '../transactions/schema';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Formulário da caixinha → colunas de `savings_goals` (sem id). */
export const goalSchema = z
  .object({
    name: z.string().trim().min(1, 'Dê um nome.').max(40, 'Use até 40 caracteres.'),
    target: amountSchema(false),
    deadline: z
      .string()
      .default('')
      .refine((v) => v === '' || MONTH.test(v), 'Escolha um mês ou deixe em branco.'),
  })
  .transform((v) => ({
    name: v.name,
    target_cents: v.target,
    deadline_month: v.deadline === '' ? null : monthInputToMonth(v.deadline),
  }));

export const movementSchema = z.object({
  amount: amountSchema(false),
  occurred_on: z.string().refine(isRealDate, 'Data inválida.'),
});
