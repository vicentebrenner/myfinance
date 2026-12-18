import { useState } from 'react';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { QueryStatus } from '../../components/QueryStatus';
import { useToast } from '../../components/useToast';
import { addDays, addMonths, monthOf, todaySP } from '../../lib/dates';
import { formatBRL } from '../../lib/money';
import { useRecurringStatus, type RecurringStatusRow } from '../recurring/api';
import { MarkPaidForm } from '../recurring/MarkPaidForm';
import { dueSoon } from './dueSoon';
import { tr } from '../../lib/i18n';

/** Fixos pendentes e atrasados que vencem nos próximos 7 dias, com "Marcar como pago". */
export function DueSoonList() {
  const today = todaySP();
  const month = monthOf(today);
  const crosses = monthOf(addDays(today, 7)) !== month;
  const current = useRecurringStatus(month);
  // Perto do fim do mês, os próximos 7 dias entram no mês seguinte.
  const next = useRecurringStatus(addMonths(month, 1));
  const [paying, setPaying] = useState<RecurringStatusRow>();
  const toast = useToast();
  const rows = dueSoon([...(current.data ?? []), ...(crosses ? (next.data ?? []) : [])], today);

  return (
    <section aria-labelledby="due-title" className="flex flex-col gap-2">
      <h2 id="due-title" className="text-lg font-semibold">
        {tr('Vence nos próximos 7 dias', 'Due in the next 7 days')}
      </h2>
      {/* Perto da virada, um erro no mês seguinte também aparece (senão a lista ficaria incompleta). */}
      <QueryStatus query={current}>
        <QueryStatus query={crosses ? next : current}>
          {rows.length === 0 ? (
            <p className="text-muted">
              {tr('Nada vence nos próximos 7 dias.', 'Nothing due in the next 7 days.')}
            </p>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
              {rows.map((r) => (
                <li
                  key={`${r.id}-${r.due_on}`}
                  className="flex flex-wrap items-center justify-between gap-2 p-4"
                >
                  <div>
                    <p className="font-medium">{r.name}</p>
                    <p className="text-sm text-muted">
                      {r.status === 'late'
                        ? tr('atrasado', 'late')
                        : tr(
                            `dia ${Number(r.due_on.slice(8, 10))}`,
                            `day ${Number(r.due_on.slice(8, 10))}`,
                          )}{' '}
                      · {formatBRL(r.amount_cents)}
                    </p>
                  </div>
                  <Button variant="secondary" onClick={() => setPaying(r)}>
                    {tr('Marcar como pago', 'Mark as paid')}
                    <span className="sr-only"> {r.name}</span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </QueryStatus>
      </QueryStatus>

      {paying && (
        <Dialog title={tr('Marcar como pago', 'Mark as paid')} onClose={() => setPaying(undefined)}>
          <MarkPaidForm
            row={paying}
            month={monthOf(paying.due_on)}
            onDone={() => {
              setPaying(undefined);
              toast.show(tr('Pagamento marcado.', 'Payment marked.'));
            }}
          />
        </Dialog>
      )}
    </section>
  );
}
