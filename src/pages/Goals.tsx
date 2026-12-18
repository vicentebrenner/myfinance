import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Dialog } from '../components/Dialog';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { Page } from '../components/Page';
import { ProgressBar } from '../components/ProgressBar';
import { QueryStatus } from '../components/QueryStatus';
import { useToast } from '../components/useToast';
import { CategoryBadge } from '../features/categories/CategoryBadge';
import { useGoals, type Goal } from '../features/goals/api';
import { GoalForm } from '../features/goals/GoalForm';
import { goalLook } from '../features/goals/goalLook';
import { goalPercent } from '../features/goals/goalPercent';
import { goalPaceText } from '../features/goals/goalText';
import { MovementForm } from '../features/goals/MovementForm';
import { tr } from '../lib/i18n';
import { formatMoney } from '../lib/money';

const IDEAS = [
  tr('Viagem', 'Trip'),
  tr('Reserva de emergência', 'Emergency fund'),
  tr('Presente', 'Gift'),
];

function GoalCard({ goal, onDeposit }: { goal: Goal; onDeposit: () => void }) {
  const look = goalLook(goal.name);
  return (
    <Card as="li" className="relative flex flex-col gap-4 transition hover:shadow-float">
      <div className="flex items-center gap-3">
        <CategoryBadge {...look} />
        {/* O link cobre o card inteiro; o botão Guardar fica por cima. */}
        <Link
          to={`/caixinhas/${goal.id}`}
          className="min-w-0 flex-1 text-lg font-semibold after:absolute after:inset-0 after:rounded-card"
        >
          {goal.name}
        </Link>
        <span className="text-sm font-semibold text-muted tabular-nums">{goalPercent(goal)}%</span>
      </div>
      <div className="flex flex-col gap-2">
        <p>
          <span className="text-2xl font-bold tabular-nums">{formatMoney(goal.balance_cents)}</span>{' '}
          <span className="text-sm text-muted">
            {tr(`de ${formatMoney(goal.target_cents)}`, `of ${formatMoney(goal.target_cents)}`)}
          </span>
        </p>
        <ProgressBar
          label={tr(`Progresso de ${goal.name}`, `Progress of ${goal.name}`)}
          value={goal.balance_cents}
          max={goal.target_cents}
          tone={look.color}
        />
        <p className="text-sm text-muted">{goalPaceText(goal)}</p>
      </div>
      <Button
        variant="soft"
        className="relative mt-auto self-start"
        aria-label={tr(`Guardar em ${goal.name}`, `Save to ${goal.name}`)}
        onClick={onDeposit}
      >
        {tr('Guardar', 'Save money')}
      </Button>
    </Card>
  );
}

/** Caixinhas abertas em cards, com o total guardado; as encerradas ficam num grupo recolhido. */
export function Goals() {
  const goals = useGoals();
  // Nova caixinha, com o nome já preenchido quando vem de uma ideia pronta.
  const [creating, setCreating] = useState<{ name?: string }>();
  const [depositing, setDepositing] = useState<Goal>();
  const toast = useToast();
  const open = goals.data?.filter((g) => !g.archived_at) ?? [];
  const closed = goals.data?.filter((g) => g.archived_at) ?? [];
  const total = open.reduce((sum, g) => sum + g.balance_cents, 0);

  return (
    <Page
      title={tr('Caixinhas', 'Goals')}
      description={tr(
        'Dinheiro guardado para seus objetivos.',
        'Money set aside for what you want.',
      )}
      actions={
        open.length > 0 && (
          <Button icon="plus" onClick={() => setCreating({})}>
            {tr('Nova caixinha', 'New goal')}
          </Button>
        )
      }
    >
      <QueryStatus query={goals}>
        {open.length === 0 ? (
          <Card>
            <EmptyState
              icon="piggy"
              title={tr('Nenhuma caixinha aberta.', 'No open goals.')}
              text={tr(
                'Guardar tira o dinheiro da sobra do mês, mas não é gasto. Resgatar devolve.',
                "Saving takes the money out of the month's surplus, but it isn't an expense. Withdrawing puts it back.",
              )}
            >
              <Button icon="plus" onClick={() => setCreating({})}>
                {tr('Nova caixinha', 'New goal')}
              </Button>
              <div className="mt-2 flex w-full flex-wrap justify-center gap-2">
                {IDEAS.map((name) => (
                  <Button
                    key={name}
                    small
                    variant="secondary"
                    icon={goalLook(name).icon}
                    onClick={() => setCreating({ name })}
                  >
                    {name}
                  </Button>
                ))}
              </div>
            </EmptyState>
          </Card>
        ) : (
          <>
            <Card aria-label={tr('Total guardado', 'Total saved')}>
              <h2 className="text-sm font-medium text-muted">
                {tr('Total guardado', 'Total saved')}
              </h2>
              <p className="text-[2.5rem] leading-tight font-bold tracking-tight tabular-nums md:text-5xl">
                {formatMoney(total)}
              </p>
            </Card>
            <ul
              aria-label={tr('Caixinhas abertas', 'Open goals')}
              className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
            >
              {open.map((g) => (
                <GoalCard key={g.id} goal={g} onDeposit={() => setDepositing(g)} />
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => setCreating({})}
                  className="flex h-full min-h-40 w-full flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-border font-medium text-primary hover:bg-primary-soft"
                >
                  <Icon name="plus" className="size-7" />
                  {tr('Criar outra', 'Create another')}
                </button>
              </li>
            </ul>
          </>
        )}
        {closed.length > 0 && (
          <details>
            <summary className="min-h-11 cursor-pointer content-center font-medium">
              {tr(`Encerradas (${closed.length})`, `Closed (${closed.length})`)}
            </summary>
            <ul
              aria-label={tr('Caixinhas encerradas', 'Closed goals')}
              className="mt-2 divide-y divide-border/70 overflow-hidden rounded-card bg-surface shadow-card"
            >
              {closed.map((g) => (
                <li key={g.id}>
                  <Link
                    to={`/caixinhas/${g.id}`}
                    className="flex min-h-16 items-center gap-3 px-4 hover:bg-fill/60"
                  >
                    <CategoryBadge icon={goalLook(g.name).icon} color="gray" />
                    <span className="flex-1 font-medium">{g.name}</span>
                    <Icon name="right" className="size-5 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )}
      </QueryStatus>

      {creating && (
        <Dialog title={tr('Nova caixinha', 'New goal')} onClose={() => setCreating(undefined)}>
          <GoalForm
            name={creating.name}
            onDone={() => {
              setCreating(undefined);
              toast.show(tr('Caixinha criada.', 'Goal created.'));
            }}
          />
        </Dialog>
      )}
      {depositing && (
        <Dialog title={tr('Guardar', 'Save money')} onClose={() => setDepositing(undefined)}>
          <MovementForm
            goal={depositing}
            kind="deposit"
            onDone={() => {
              setDepositing(undefined);
              toast.show(tr('Valor guardado.', 'Amount saved.'));
            }}
          />
        </Dialog>
      )}
    </Page>
  );
}
