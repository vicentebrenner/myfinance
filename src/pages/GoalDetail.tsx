import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CardTitle } from '../components/CardTitle';
import { Ring } from '../components/charts';
import { Dialog } from '../components/Dialog';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { Menu, type MenuItem } from '../components/Menu';
import { Page } from '../components/Page';
import { QueryStatus } from '../components/QueryStatus';
import { useToast } from '../components/useToast';
import { colorLook } from '../features/categories/look';
import {
  useCloseGoal,
  useDeleteClosedGoal,
  useDeleteGoal,
  useDeleteMovement,
  useGoalMovements,
  useGoals,
  useMoveGoal,
  useRecentMovements,
  useSaveGoal,
  type Goal,
  type Movement,
} from '../features/goals/api';
import { BalanceChart } from '../features/goals/BalanceChart';
import { EditMovementForm } from '../features/goals/EditMovementForm';
import { GoalForm } from '../features/goals/GoalForm';
import { goalLook } from '../features/goals/goalLook';
import { goalEstimateText } from '../features/goals/goalPace';
import { goalPercent } from '../features/goals/goalPercent';
import { goalPaceText } from '../features/goals/goalText';
import { MovementForm } from '../features/goals/MovementForm';
import { YieldCard } from '../features/goals/YieldCard';
import { formatDate } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { tr } from '../lib/i18n';
import { formatMoney } from '../lib/money';

type Open = 'deposit' | 'withdrawal' | 'edit' | 'close' | 'sure' | 'delete';

function Movements({ goal }: { goal: Goal }) {
  const movements = useGoalMovements(goal.id);
  const remove = useDeleteMovement();
  const restore = useMoveGoal();
  const [editing, setEditing] = useState<Movement>();
  const toast = useToast();

  /** Apaga na hora; o "Desfazer" recria a mesma movimentação, com o mesmo id. */
  function removeWithUndo(m: Movement) {
    remove.mutate(m.id, {
      onError: (e) => toast.show(errorMessage(e)),
      onSuccess: () =>
        toast.show(tr('Movimentação apagada.', 'Movement deleted.'), {
          label: tr('Desfazer', 'Undo'),
          onAction: () => restore.mutate(m, { onError: (e) => toast.show(errorMessage(e)) }),
        }),
    });
  }

  const describe = (m: Movement) =>
    tr(
      `${m.kind === 'deposit' ? 'Guardado' : 'Resgatado'} ${formatMoney(m.amount_cents)} em ${formatDate(m.occurred_on)}`,
      `${m.kind === 'deposit' ? 'Saved' : 'Withdrawn'} ${formatMoney(m.amount_cents)} on ${formatDate(m.occurred_on)}`,
    );

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {movements.data && <BalanceChart goal={goal} movements={movements.data} />}
      <Card aria-labelledby="movements-title">
        <CardTitle id="movements-title">{tr('Movimentações', 'Movements')}</CardTitle>
        <QueryStatus query={movements}>
          {movements.data?.length === 0 ? (
            <EmptyState
              compact
              icon="piggy"
              title={tr('Nada guardado ainda.', 'Nothing saved yet.')}
            />
          ) : (
            <ul className="divide-y divide-border/70">
              {movements.data?.map((m) => {
                const deposit = m.kind === 'deposit';
                return (
                  <li key={m.id} className="flex items-center gap-3 py-2">
                    <span
                      aria-hidden="true"
                      className={`flex size-9 shrink-0 items-center justify-center rounded-full ${deposit ? 'bg-primary-soft text-primary' : 'bg-fill text-muted'}`}
                    >
                      <Icon name={deposit ? 'arrow-up' : 'arrow-down'} className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block font-semibold tabular-nums ${deposit ? 'text-primary' : ''}`}
                      >
                        {deposit ? '+' : '−'}
                        {formatMoney(m.amount_cents)}
                      </span>
                      <span className="block text-sm text-muted">
                        {deposit ? tr('Guardado', 'Saved') : tr('Resgatado', 'Withdrawn')}
                        {` · ${formatDate(m.occurred_on)}`}
                      </span>
                    </span>
                    {!goal.archived_at && (
                      <span className="-mr-2 flex">
                        <IconButton
                          icon="pencil"
                          label={tr(`Editar: ${describe(m)}`, `Edit: ${describe(m)}`)}
                          onClick={() => setEditing(m)}
                        />
                        <IconButton
                          icon="trash"
                          label={tr(`Apagar: ${describe(m)}`, `Delete: ${describe(m)}`)}
                          onClick={() => removeWithUndo(m)}
                        />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </QueryStatus>
      </Card>
      {editing && (
        <Dialog
          title={tr('Corrigir valor', 'Fix the amount')}
          onClose={() => setEditing(undefined)}
        >
          <EditMovementForm
            movement={editing}
            onDone={() => {
              setEditing(undefined);
              toast.show(tr('Valor corrigido.', 'Amount fixed.'));
            }}
          />
        </Dialog>
      )}
    </div>
  );
}

export function GoalDetail() {
  const { id } = useParams();
  const goals = useGoals();
  const recent = useRecentMovements().data ?? [];
  const goal = goals.data?.find((g) => g.id === id);
  const [open, setOpen] = useState<Open>();
  const toast = useToast();
  const navigate = useNavigate();
  const close = useCloseGoal();
  const remove = useDeleteGoal();
  const removeClosed = useDeleteClosedGoal();
  const restore = useSaveGoal();

  function done(message: string) {
    setOpen(undefined);
    toast.show(message);
  }

  function closeGoal(g: Goal) {
    close.mutate(g.id, {
      onSuccess: () => done(tr('Caixinha encerrada.', 'Goal closed.')),
      onError: (e) => toast.show(errorMessage(e)),
    });
  }

  function deleteClosed(g: Goal) {
    removeClosed.mutate(g.id, {
      onError: (e) => toast.show(errorMessage(e)),
      onSuccess: () => {
        void navigate('/caixinhas');
        toast.show(tr('Caixinha excluída.', 'Goal deleted.'));
      },
    });
  }

  /** Sem movimentação: apaga na hora; o "Desfazer" recria com o mesmo id. */
  function removeWithUndo(g: Goal) {
    const { name, target_cents, deadline_month } = g;
    remove.mutate(g.id, {
      onError: (e) => toast.show(errorMessage(e)),
      onSuccess: () => {
        void navigate('/caixinhas');
        toast.show(tr('Caixinha apagada.', 'Goal deleted.'), {
          label: tr('Desfazer', 'Undo'),
          onAction: () =>
            restore.mutate(
              { id: g.id, isNew: true, input: { name, target_cents, deadline_month } },
              { onError: (e) => toast.show(errorMessage(e)) },
            ),
        });
      },
    });
  }

  const back = { to: '/caixinhas', label: tr('Voltar para Caixinhas', 'Back to Goals') };
  if (!goal)
    return (
      <Page title={tr('Caixinha', 'Goal')} back={back}>
        <QueryStatus query={goals}>
          <Card>
            <EmptyState
              icon="piggy"
              title={tr('Caixinha não encontrada.', 'Goal not found.')}
              text={tr('Ela pode ter sido apagada.', 'It may have been deleted.')}
            />
          </Card>
        </QueryStatus>
      </Page>
    );

  const look = goalLook(goal.name);
  const last: MenuItem =
    goal.movement_count === 0
      ? {
          label: tr('Apagar caixinha', 'Delete goal'),
          icon: 'trash',
          danger: true,
          onSelect: () => removeWithUndo(goal),
        }
      : {
          label: tr('Encerrar caixinha', 'Close goal'),
          icon: 'archive',
          onSelect: () => setOpen('close'),
        };
  return (
    <Page
      title={goal.name}
      description={goal.archived_at ? tr('Encerrada', 'Closed') : undefined}
      back={back}
      actions={
        goal.archived_at ? (
          <Button variant="secondary" icon="trash" onClick={() => setOpen('delete')}>
            {tr('Excluir', 'Delete')}
          </Button>
        ) : (
          <Menu
            label={tr('Opções da caixinha', 'Goal options')}
            items={[
              {
                label: tr('Editar', 'Edit'),
                icon: 'pencil',
                onSelect: () => setOpen('edit'),
              },
              last,
            ]}
          />
        )
      }
    >
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card
            aria-label={tr('Saldo', 'Balance')}
            className="flex flex-col items-center gap-4 text-center"
          >
            <Ring
              percent={goalPercent(goal)}
              label={tr(`Progresso de ${goal.name}`, `Progress of ${goal.name}`)}
              className={colorLook(look.color).stroke}
              size="size-52"
            >
              <span className="flex flex-col items-center gap-1">
                <Icon name={look.icon} className="size-9 text-muted" />
                <span className="text-3xl font-bold tabular-nums">{goalPercent(goal)}%</span>
              </span>
            </Ring>
            <div>
              <p className="text-[min(1.875rem,7.5vw)] leading-tight font-bold tracking-tight tabular-nums">
                {formatMoney(goal.balance_cents)}
              </p>
              <p className="text-muted">
                {tr(`de ${formatMoney(goal.target_cents)}`, `of ${formatMoney(goal.target_cents)}`)}
              </p>
            </div>
            {!goal.archived_at && (
              <>
                <p className="text-sm text-muted">
                  {[goalPaceText(goal), goalEstimateText(goal, recent)].filter(Boolean).join(' ')}
                </p>
                <div className="flex w-full gap-2 [&>*]:flex-1">
                  <Button onClick={() => setOpen('deposit')}>{tr('Guardar', 'Save money')}</Button>
                  <Button variant="secondary" onClick={() => setOpen('withdrawal')}>
                    {tr('Resgatar', 'Withdraw')}
                  </Button>
                </div>
              </>
            )}
          </Card>
          <YieldCard goal={goal} />
        </div>
        <Movements goal={goal} />
      </div>

      {(open === 'deposit' || open === 'withdrawal') && (
        <Dialog
          title={open === 'deposit' ? tr('Guardar', 'Save money') : tr('Resgatar', 'Withdraw')}
          onClose={() => setOpen(undefined)}
        >
          <MovementForm
            goal={goal}
            kind={open}
            onDone={() =>
              done(
                open === 'deposit'
                  ? tr('Valor guardado.', 'Amount saved.')
                  : tr('Valor resgatado.', 'Amount withdrawn.'),
              )
            }
          />
        </Dialog>
      )}
      {open === 'edit' && (
        <Dialog title={tr('Editar caixinha', 'Edit goal')} onClose={() => setOpen(undefined)}>
          <GoalForm goal={goal} onDone={() => done(tr('Caixinha salva.', 'Goal saved.'))} />
        </Dialog>
      )}
      {open === 'close' && (
        <Dialog title={tr('Encerrar caixinha', 'Close goal')} onClose={() => setOpen(undefined)}>
          <div className="flex flex-col gap-4">
            <p>
              {goal.balance_cents > 0
                ? tr(
                    `Os ${formatMoney(goal.balance_cents)} voltam para a sobra deste mês. A caixinha fica nas encerradas, com o histórico, e não recebe mais dinheiro.`,
                    `The ${formatMoney(goal.balance_cents)} goes back to this month's surplus. The goal stays under closed goals, with its history, and can't receive more money.`,
                  )
                : tr(
                    'A caixinha fica nas encerradas, com o histórico, e não recebe mais dinheiro.',
                    "The goal stays under closed goals, with its history, and can't receive more money.",
                  )}
            </p>
            <div className="flex gap-2 [&>*]:flex-1">
              <Button variant="secondary" onClick={() => setOpen(undefined)}>
                {tr('Cancelar', 'Cancel')}
              </Button>
              <Button onClick={() => setOpen('sure')}>
                {goal.balance_cents > 0
                  ? tr('Resgatar e encerrar', 'Withdraw and close')
                  : tr('Encerrar', 'Close goal')}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
      {open === 'delete' && (
        <Dialog title={tr('Excluir caixinha?', 'Delete goal?')} onClose={() => setOpen(undefined)}>
          <div className="flex flex-col gap-4">
            <p>
              <strong>{goal.name}</strong>
              {tr(
                ' sai do app com todas as movimentações, e os valores dela deixam de contar nos meses. Não dá para desfazer.',
                " is removed with all its movements, and its amounts no longer count in your months. This can't be undone.",
              )}
            </p>
            <div className="flex gap-2 [&>*]:flex-1">
              <Button variant="secondary" onClick={() => setOpen(undefined)}>
                {tr('Cancelar', 'Cancel')}
              </Button>
              <Button
                variant="danger"
                busy={removeClosed.isPending}
                onClick={() => deleteClosed(goal)}
              >
                {tr('Excluir', 'Delete')}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
      {open === 'sure' && (
        <Dialog title={tr('Tem certeza?', 'Are you sure?')} onClose={() => setOpen(undefined)}>
          <div className="flex gap-2 [&>*]:flex-1">
            <Button variant="secondary" onClick={() => setOpen(undefined)}>
              {tr('Não', 'No')}
            </Button>
            <Button variant="danger" busy={close.isPending} onClick={() => closeGoal(goal)}>
              {tr('Sim, encerrar', 'Yes, close it')}
            </Button>
          </div>
        </Dialog>
      )}
    </Page>
  );
}
