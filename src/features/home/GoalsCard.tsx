import { Link } from 'react-router';
import { buttonClass } from '../../components/buttonClass';
import { Card } from '../../components/Card';
import { CardTitle } from '../../components/CardTitle';
import { Ring } from '../../components/charts';
import { EmptyState } from '../../components/EmptyState';
import { QueryStatus } from '../../components/QueryStatus';
import { tr } from '../../lib/i18n';
import { formatMoney } from '../../lib/money';
import { useGoals } from '../goals/api';
import { goalPercent } from '../goals/goalPercent';

/** As duas caixinhas abertas com mais saldo, com o progresso em anel. */
export function GoalsCard() {
  const goals = useGoals();
  const top = (goals.data ?? [])
    .filter((g) => !g.archived_at)
    .sort((a, b) => b.balance_cents - a.balance_cents)
    .slice(0, 2);
  return (
    <Card aria-labelledby="goals-title">
      <CardTitle
        id="goals-title"
        link={{ to: '/caixinhas', label: tr('Ver caixinhas', 'See goals') }}
      >
        {tr('Caixinhas', 'Goals')}
      </CardTitle>
      <QueryStatus query={goals}>
        {top.length === 0 ? (
          <EmptyState compact icon="piggy" title={tr('Nenhuma caixinha aberta.', 'No open goals.')}>
            <Link to="/caixinhas" className={buttonClass('soft', true)}>
              {tr('Criar caixinha', 'Create a goal')}
            </Link>
          </EmptyState>
        ) : (
          <ul className="grid grid-cols-2 gap-3">
            {top.map((g) => (
              <li key={g.id}>
                <Link
                  to={`/caixinhas/${g.id}`}
                  className="flex h-full flex-col items-center gap-2 rounded-2xl bg-fill/60 px-2 py-4 text-center hover:bg-fill"
                >
                  <Ring
                    percent={goalPercent(g)}
                    label={tr(`Progresso de ${g.name}`, `Progress of ${g.name}`)}
                  >
                    <span className="text-sm font-semibold tabular-nums">{goalPercent(g)}%</span>
                  </Ring>
                  <span className="font-medium">{g.name}</span>
                  <span className="max-w-full text-sm wrap-anywhere text-muted">
                    {tr(
                      `${formatMoney(g.balance_cents)} de ${formatMoney(g.target_cents)}`,
                      `${formatMoney(g.balance_cents)} of ${formatMoney(g.target_cents)}`,
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </QueryStatus>
    </Card>
  );
}
