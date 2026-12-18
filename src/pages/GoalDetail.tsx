import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { QueryStatus } from '../components/QueryStatus';
import { useToast } from '../components/useToast';
import {
  useCloseGoal,
  useDeleteGoal,
  useDeleteMovement,
  useGoalMovements,
  useGoals,
  useMoveGoal,
  useSaveGoal,
  type Goal,
  type Movement,
} from '../features/goals/api';
import { GoalBar } from '../features/goals/GoalBar';
import { GoalForm } from '../features/goals/GoalForm';
import { goalPaceText } from '../features/goals/goalText';
import { MovementForm } from '../features/goals/MovementForm';
import { errorMessage } from '../lib/errors';
import { formatBRL } from '../lib/money';

type Open = 'deposit' | 'withdrawal' | 'edit' | 'close';

const formatDate = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

function Movements({ goal }: { goal: Goal }) {
  const movements = useGoalMovements(goal.id);
  const remove = useDeleteMovement();
  const restore = useMoveGoal();
  const toast = useToast();

  /** Apaga na hora; o "Desfazer" recria a mesma movimentação, com o mesmo id. */
  function removeWithUndo(m: Movement) {
    remove.mutate(m.id, {
      onError: (e) => toast.show(errorMessage(e)),
      onSuccess: () =>
        toast.show('Movimentação apagada.', {
          label: 'Desfazer',
          onAction: () => restore.mutate(m, { onError: (e) => toast.show(errorMessage(e)) }),
        }),
    });
  }

  return (
    <section aria-labelledby="movements-title" className="flex flex-col gap-2">
      <h2 id="movements-title" className="text-lg font-semibold">
        Movimentações
      </h2>
      <QueryStatus query={movements}>
        {movements.data?.length === 0 ? (
          <p className="text-muted">Nada guardado ainda.</p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {movements.data?.map((m) => {
              const label = m.kind === 'deposit' ? 'Guardado' : 'Resgatado';
              return (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <span>
                    {formatDate(m.occurred_on)} · {label}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="font-medium">
                      {m.kind === 'deposit' ? '' : '− '}
                      {formatBRL(m.amount_cents)}
                    </span>
                    {!goal.archived_at && (
                      <button
                        type="button"
                        aria-label={`Apagar: ${label} ${formatBRL(m.amount_cents)} em ${formatDate(m.occurred_on)}`}
                        onClick={() => removeWithUndo(m)}
                        className="min-h-11 px-2 text-sm text-primary underline"
                      >
                        Apagar
                      </button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </QueryStatus>
    </section>
  );
}

/** Uma caixinha: saldo, ritmo, guardar, resgatar, editar, encerrar e as movimentações. */
export function GoalDetail() {
  const { id } = useParams();
  const goals = useGoals();
  const goal = goals.data?.find((g) => g.id === id);
  const [open, setOpen] = useState<Open>();
  const toast = useToast();
  const navigate = useNavigate();
  const close = useCloseGoal();
  const remove = useDeleteGoal();
  const restore = useSaveGoal();

  function done(message: string) {
    setOpen(undefined);
    toast.show(message);
  }

  function closeGoal(g: Goal) {
    close.mutate(g.id, {
      onSuccess: () => done('Caixinha encerrada.'),
      onError: (e) => toast.show(errorMessage(e)),
    });
  }

  /** Sem movimentação: apaga na hora; o "Desfazer" recria com o mesmo id. */
  function removeWithUndo(g: Goal) {
    remove.mutate(g.id, {
      onError: (e) => toast.show(errorMessage(e)),
      onSuccess: () => {
        void navigate('/caixinhas');
        toast.show('Caixinha apagada.', {
          label: 'Desfazer',
          onAction: () =>
            restore.mutate(
              {
                id: g.id,
                isNew: true,
                input: {
                  name: g.name,
                  target_cents: g.target_cents,
                  deadline_month: g.deadline_month,
                },
              },
              { onError: (e) => toast.show(errorMessage(e)) },
            ),
        });
      },
    });
  }

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 px-5 py-8">
      <Link to="/caixinhas" className="self-start text-primary underline">
        ‹ Caixinhas
      </Link>
      <QueryStatus query={goals}>
        {!goal ? (
          <p className="rounded-lg border border-border bg-surface p-5">
            Caixinha não encontrada. Ela pode ter sido apagada.
          </p>
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold">{goal.name}</h1>
              {goal.archived_at && <p className="text-sm font-medium text-muted">Encerrada</p>}
            </div>
            <section
              aria-label="Saldo"
              className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-5"
            >
              <p className="text-4xl font-semibold">{formatBRL(goal.balance_cents)}</p>
              <p>de {formatBRL(goal.target_cents)}</p>
              {!goal.archived_at && (
                <>
                  <GoalBar goal={goal} />
                  <p className="text-sm text-muted">{goalPaceText(goal)}</p>
                </>
              )}
            </section>
            {!goal.archived_at && (
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setOpen('deposit')}>Guardar</Button>
                <Button variant="secondary" onClick={() => setOpen('withdrawal')}>
                  Resgatar
                </Button>
                <Button variant="secondary" onClick={() => setOpen('edit')}>
                  Editar
                </Button>
                {goal.movement_count === 0 ? (
                  <Button
                    variant="secondary"
                    busy={remove.isPending}
                    onClick={() => removeWithUndo(goal)}
                  >
                    Apagar
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    busy={close.isPending}
                    onClick={() => (goal.balance_cents > 0 ? setOpen('close') : closeGoal(goal))}
                  >
                    Encerrar
                  </Button>
                )}
              </div>
            )}
            <Movements goal={goal} />

            {(open === 'deposit' || open === 'withdrawal') && (
              <Dialog
                title={open === 'deposit' ? 'Guardar' : 'Resgatar'}
                onClose={() => setOpen(undefined)}
              >
                <MovementForm
                  goal={goal}
                  kind={open}
                  onDone={() => done(open === 'deposit' ? 'Valor guardado.' : 'Valor resgatado.')}
                />
              </Dialog>
            )}
            {open === 'edit' && (
              <Dialog title="Editar caixinha" onClose={() => setOpen(undefined)}>
                <GoalForm goal={goal} onDone={() => done('Caixinha salva.')} />
              </Dialog>
            )}
            {open === 'close' && (
              <Dialog
                title={`Resgatar ${formatBRL(goal.balance_cents)} e encerrar?`}
                onClose={() => setOpen(undefined)}
              >
                <div className="flex flex-col gap-4">
                  <p>
                    O saldo volta para a sobra deste mês e <strong>{goal.name}</strong> fica nas
                    encerradas, com o histórico.
                  </p>
                  <div className="flex gap-2 [&>*]:flex-1">
                    <Button variant="secondary" onClick={() => setOpen(undefined)}>
                      Cancelar
                    </Button>
                    <Button variant="danger" busy={close.isPending} onClick={() => closeGoal(goal)}>
                      Resgatar e encerrar
                    </Button>
                  </div>
                </div>
              </Dialog>
            )}
          </>
        )}
      </QueryStatus>
    </main>
  );
}
