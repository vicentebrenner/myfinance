import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { QueryStatus } from '../components/QueryStatus';
import { useToast } from '../components/useToast';
import { useGoals, type Goal } from '../features/goals/api';
import { GoalBar } from '../features/goals/GoalBar';
import { GoalForm } from '../features/goals/GoalForm';
import { goalPaceText } from '../features/goals/goalText';
import { formatBRL } from '../lib/money';

function GoalItem({ goal }: { goal: Goal }) {
  return (
    <li className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={`/caixinhas/${goal.id}`}
          className="min-h-11 content-center font-medium underline"
        >
          {goal.name}
        </Link>
        <p className="text-sm">
          {formatBRL(goal.balance_cents)} de {formatBRL(goal.target_cents)}
        </p>
      </div>
      {!goal.archived_at && (
        <>
          <GoalBar goal={goal} />
          <p className="text-sm text-muted">{goalPaceText(goal)}</p>
        </>
      )}
    </li>
  );
}

const listClass =
  'divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface';

/** Caixinhas abertas com o progresso; as encerradas ficam num grupo recolhido. */
export function Goals() {
  const goals = useGoals();
  const [creating, setCreating] = useState(false);
  const toast = useToast();
  const open = goals.data?.filter((g) => !g.archived_at) ?? [];
  const closed = goals.data?.filter((g) => g.archived_at) ?? [];

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Caixinhas</h1>
        <Button onClick={() => setCreating(true)}>Nova caixinha</Button>
      </div>
      <p className="text-sm text-muted">
        Guardar numa caixinha tira o dinheiro da sobra do mês, mas não é gasto. Resgatar devolve.
      </p>

      <QueryStatus query={goals}>
        {open.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface p-5">
            Nenhuma caixinha aberta. Crie uma para juntar dinheiro para um objetivo.
          </p>
        ) : (
          <ul aria-label="Caixinhas abertas" className={listClass}>
            {open.map((g) => (
              <GoalItem key={g.id} goal={g} />
            ))}
          </ul>
        )}
        {closed.length > 0 && (
          <details className="flex flex-col gap-2">
            <summary className="min-h-11 cursor-pointer content-center font-medium">
              Encerradas ({closed.length})
            </summary>
            <ul aria-label="Caixinhas encerradas" className={listClass}>
              {closed.map((g) => (
                <GoalItem key={g.id} goal={g} />
              ))}
            </ul>
          </details>
        )}
      </QueryStatus>

      {creating && (
        <Dialog title="Nova caixinha" onClose={() => setCreating(false)}>
          <GoalForm
            onDone={() => {
              setCreating(false);
              toast.show('Caixinha criada.');
            }}
          />
        </Dialog>
      )}
    </main>
  );
}
