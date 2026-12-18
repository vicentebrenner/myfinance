import { useState } from 'react';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { CardTitle } from '../../components/CardTitle';
import { Dialog } from '../../components/Dialog';
import { EmptyState } from '../../components/EmptyState';
import { QueryStatus } from '../../components/QueryStatus';
import { useToast } from '../../components/useToast';
import { addDays, addMonths, monthOf, todaySP } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { useCategoryMap } from '../categories/api';
import { CategoryBadge } from '../categories/CategoryBadge';
import { useRecurringStatus, type RecurringStatusRow } from '../recurring/api';
import { MarkPaidForm } from '../recurring/MarkPaidForm';
import { dueSoon } from './dueSoon';

/** Fixos pendentes e atrasados que vencem nos próximos 7 dias, com o botão de marcar como pago. */
export function DueSoonList() {
  const today = todaySP();
  const month = monthOf(today);
  const crosses = monthOf(addDays(today, 7)) !== month;
  const current = useRecurringStatus(month);
  // Perto do fim do mês, os próximos 7 dias entram no mês seguinte.
  const next = useRecurringStatus(addMonths(month, 1));
  const categories = useCategoryMap();
  const [paying, setPaying] = useState<RecurringStatusRow>();
  const toast = useToast();
  const rows = dueSoon([...(current.data ?? []), ...(crosses ? (next.data ?? []) : [])], today);

  return (
    <Card aria-labelledby="due-title" className="max-lg:order-first">
      <CardTitle id="due-title" link={{ to: '/fixos', label: tr('Ver fixos', 'See all') }}>
        {tr('Vence em 7 dias', 'Due in 7 days')}
      </CardTitle>
      {/* Perto da virada, um erro no mês seguinte também aparece (senão a lista ficaria incompleta). */}
      <QueryStatus query={current}>
        <QueryStatus query={crosses ? next : current}>
          {rows.length === 0 ? (
            <EmptyState
              compact
              icon="check"
              title={tr('Nada vence nos próximos 7 dias.', 'Nothing due in the next 7 days.')}
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {rows.map((r) => {
                const category = categories.get(r.category_id);
                const day = Number(r.due_on.slice(8, 10));
                return (
                  <li key={`${r.id}-${r.due_on}`} className="flex items-center gap-3">
                    <CategoryBadge color={category?.color} icon={category?.icon} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{r.name}</p>
                      <p className="text-sm text-muted">
                        {r.status === 'late' ? (
                          <span className="font-semibold text-danger">
                            {tr('atrasado', 'late')}
                          </span>
                        ) : (
                          tr(`dia ${day}`, `day ${day}`)
                        )}{' '}
                        · {formatMoney(r.amount_cents)}
                      </p>
                    </div>
                    <Button
                      small
                      variant="soft"
                      icon="check"
                      aria-label={tr(`Pago: ${r.name}`, `Paid: ${r.name}`)}
                      title={tr('Marcar como pago', 'Mark as paid')}
                      onClick={() => setPaying(r)}
                    >
                      {tr('Pago', 'Paid')}
                    </Button>
                  </li>
                );
              })}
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
    </Card>
  );
}
