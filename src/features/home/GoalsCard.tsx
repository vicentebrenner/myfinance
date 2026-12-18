import { Link } from 'react-router';
import { QueryStatus } from '../../components/QueryStatus';
import { formatBRL } from '../../lib/money';
import { useGoals } from '../goals/api';
import { GoalBar } from '../goals/GoalBar';

/** As duas caixinhas abertas com mais saldo, com o progresso. */
export function GoalsCard() {
  const goals = useGoals();
  const top = (goals.data ?? [])
    .filter((g) => !g.archived_at)
    .sort((a, b) => b.balance_cents - a.balance_cents)
    .slice(0, 2);
  return (
    <section aria-labelledby="goals-title" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 id="goals-title" className="text-lg font-semibold">
          Caixinhas
        </h2>
        <Link to="/caixinhas" className="text-primary underline">
          Ver caixinhas
        </Link>
      </div>
      <QueryStatus query={goals}>
        {top.length === 0 ? (
          <p className="text-muted">Nenhuma caixinha aberta.</p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {top.map((g) => (
              <li key={g.id} className="flex flex-col gap-2 p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <Link to={`/caixinhas/${g.id}`} className="font-medium underline">
                    {g.name}
                  </Link>
                  <span className="text-sm">
                    {formatBRL(g.balance_cents)} de {formatBRL(g.target_cents)}
                  </span>
                </div>
                <GoalBar goal={g} />
              </li>
            ))}
          </ul>
        )}
      </QueryStatus>
    </section>
  );
}
