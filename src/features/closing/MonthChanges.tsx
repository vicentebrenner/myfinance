import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../app/session';
import { Card } from '../../components/Card';
import { CardTitle } from '../../components/CardTitle';
import { addMonths, formatDayMonth, lastDayOf } from '../../lib/dates';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { loadDb } from '../auth/client';
import { useBudgetStatus } from '../budget/api';
import { useCategoryMap } from '../categories/api';
import { CategoryBadge } from '../categories/CategoryBadge';
import { compareText } from '../home/compareText';
import { biggestChanges } from './changes';

function useBiggestExpense(month: string) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: ['transactions', userId, 'biggest', month],
    enabled: !!userId,
    queryFn: async () => {
      const db = await loadDb();
      const { data, error } = await db
        .from('transactions')
        .select('amount_cents, description, category_id, occurred_on')
        .eq('kind', 'expense')
        .gte('occurred_on', month)
        .lte('occurred_on', lastDayOf(month))
        .order('amount_cents', { ascending: false })
        .limit(1);
      if (error) throw error;
      return data[0] ?? null;
    },
  });
}

/** O que subiu, o que caiu e o maior gasto. Sem nada para dizer, não aparece. */
export function MonthChanges({ month }: { month: string }) {
  const previous = addMonths(month, -1);
  const now = useBudgetStatus(month).data;
  const before = useBudgetStatus(previous).data;
  const biggest = useBiggestExpense(month).data;
  const categories = useCategoryMap();
  if (!now || !before || biggest === undefined) return null;
  const changes = biggestChanges(now, before);
  if (changes.length === 0 && !biggest) return null;
  const category = categories.get(biggest?.category_id ?? '');

  return (
    <Card aria-labelledby="changes-title">
      <CardTitle id="changes-title">{tr('O que mudou', 'What changed')}</CardTitle>
      <ul aria-label={tr('O que mudou', 'What changed')} className="divide-y divide-border/70">
        {changes.map((c) => (
          <Line
            key={c.category_id}
            look={categories.get(c.category_id)}
            title={c.name}
            detail={compareText(c.now, c.before, previous)!}
            cents={c.now}
          />
        ))}
        {biggest && (
          <Line
            look={category}
            title={biggest.description ?? category?.name ?? tr('Gasto', 'Expense')}
            detail={tr(
              `Maior gasto do mês, em ${formatDayMonth(biggest.occurred_on)}`,
              `Biggest expense of the month, on ${formatDayMonth(biggest.occurred_on)}`,
            )}
            cents={biggest.amount_cents}
          />
        )}
      </ul>
    </Card>
  );
}

function Line({
  look,
  title,
  detail,
  cents,
}: {
  look: { color: string; icon: string } | undefined;
  title: string;
  detail: string;
  cents: number;
}) {
  return (
    <li className="flex items-center gap-3 py-3">
      <CategoryBadge color={look?.color} icon={look?.icon} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{title}</p>
        <p className="text-sm text-muted">{detail}</p>
      </div>
      <p className="font-semibold tabular-nums">{formatMoney(cents)}</p>
    </li>
  );
}
