import { useState } from 'react';
import { BigMoney } from '../components/BigMoney';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Dialog } from '../components/Dialog';
import { EmptyState } from '../components/EmptyState';
import { Icon } from '../components/Icon';
import { IconButton } from '../components/IconButton';
import { listClass } from '../components/listClass';
import { Page } from '../components/Page';
import { QueryStatus } from '../components/QueryStatus';
import { useToast } from '../components/useToast';
import { useCategoryMap } from '../features/categories/api';
import { CategoryBadge } from '../features/categories/CategoryBadge';
import { ImportDialog } from '../features/import/ImportDialog';
import { RecurringForm } from '../features/recurring/RecurringForm';
import { useBills, useCharges, useDismissed } from '../features/subscriptions/api';
import {
  findDoubleCharges,
  findSubscriptions,
  isFixed,
  type Subscription,
} from '../features/subscriptions/find';
import { formatDate, formatDayMonth, monthInText, monthOf, todaySP } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { tr } from '../lib/i18n';
import { formatMoney } from '../lib/money';

/** Cobranças que se repetem, achadas nos lançamentos. */
export function Subscriptions() {
  const charges = useCharges();
  const bills = useBills();
  const categories = useCategoryMap();
  const { query: dismissals, change } = useDismissed();
  const dismissed = new Set(dismissals.data);
  const toast = useToast();
  const [creating, setCreating] = useState<Subscription>();
  const [importing, setImporting] = useState(false);

  const today = todaySP();
  const rows = charges.data ?? [];
  const found = findSubscriptions(rows, today).filter((s) => !dismissed.has(s.key));
  const raised = found.filter((s) => s.raise);
  const doubles = findDoubleCharges(rows, today).filter((d) => !dismissed.has(d.key));
  const perYear = found.reduce((sum, s) => sum + s.amount_cents * (s.yearly ? 1 : 12), 0);
  const monthly = found.filter((s) => !s.yearly);
  const yearly = found.filter((s) => s.yearly);

  const onError = (e: unknown) => toast.show(errorMessage(e));

  function dismiss(key: string, text: string) {
    change.mutate(
      { key, dismissed: true },
      {
        onError,
        onSuccess: () =>
          toast.show(text, {
            label: tr('Desfazer', 'Undo'),
            onAction: () => change.mutate({ key, dismissed: false }, { onError }),
          }),
      },
    );
  }

  const renderRow = (s: Subscription) => {
    const category = categories.get(s.category_id ?? '');
    const day = s.yearly ? formatDate : formatDayMonth;
    return (
      <li key={s.key} className="flex items-center gap-3 py-3 pr-2 pl-4">
        <CategoryBadge color={category?.color} icon={category?.icon} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{s.name}</p>
          <p className="text-sm text-muted">
            {s.next_on >= today
              ? tr(`Próxima em ${day(s.next_on)}`, `Next on ${day(s.next_on)}`)
              : tr(`Última em ${day(s.last_on)}`, `Last on ${day(s.last_on)}`)}
          </p>
          {/* Gasto fixo é mensal: a anual fica só aqui. */}
          {!s.yearly &&
            (isFixed(s, bills.data ?? []) ? (
              <p className="text-sm font-medium text-primary">
                {tr('Já está nos fixos', 'Already in fixed expenses')}
              </p>
            ) : (
              <Button
                small
                variant="soft"
                className="mt-1.5"
                aria-label={tr(`Virar gasto fixo: ${s.name}`, `Make it a fixed expense: ${s.name}`)}
                onClick={() => setCreating(s)}
              >
                {tr('Virar gasto fixo', 'Make it fixed')}
              </Button>
            ))}
        </div>
        <span className="shrink-0 font-semibold tabular-nums">{formatMoney(s.amount_cents)}</span>
        <IconButton
          icon="close"
          label={tr(`Não é assinatura: ${s.name}`, `Not a subscription: ${s.name}`)}
          disabled={change.isPending}
          onClick={() => dismiss(s.key, tr(`${s.name} saiu da lista.`, `${s.name} was removed.`))}
        />
      </li>
    );
  };

  return (
    <Page
      title={tr('Assinaturas', 'Subscriptions')}
      description={tr(
        'O que se repete nos seus lançamentos.',
        'What repeats in your transactions.',
      )}
      back={{ to: '/planejamento', label: tr('Voltar para Planejamento', 'Back to Planning') }}
    >
      <QueryStatus query={charges}>
        <QueryStatus query={bills}>
          <QueryStatus query={dismissals}>
            {found.length === 0 && doubles.length === 0 ? (
              <Card>
                <EmptyState
                  icon="play"
                  title={tr('Nenhuma assinatura encontrada.', 'No subscriptions found.')}
                  text={tr(
                    'Importe a fatura ou o extrato dos últimos 3 meses para o app achar o que se repete.',
                    'Import your card bills or statements from the last 3 months so the app can find what repeats.',
                  )}
                >
                  <Button icon="upload" onClick={() => setImporting(true)}>
                    {tr('Importar', 'Import')}
                  </Button>
                </EmptyState>
              </Card>
            ) : (
              <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <div className="flex min-w-0 flex-col gap-5 lg:order-2">
                  {found.length > 0 && (
                    <Card aria-labelledby="total-title">
                      <h2 id="total-title" className="text-sm font-medium text-muted">
                        {tr('Total por mês', 'Total per month')}
                      </h2>
                      <BigMoney cents={Math.round(perYear / 12)} />
                      <p className="mt-1 text-sm text-muted">
                        {tr(`${formatMoney(perYear)} por ano`, `${formatMoney(perYear)} per year`)}
                      </p>
                    </Card>
                  )}
                  {(raised.length > 0 || doubles.length > 0) && (
                    <section aria-labelledby="attention-title">
                      <h2
                        id="attention-title"
                        className="mb-2 px-1 text-sm font-semibold text-alert-text"
                      >
                        {tr('Vale conferir', 'Worth checking')}
                      </h2>
                      <ul aria-labelledby="attention-title" className={listClass}>
                        {raised.map((s) => (
                          <li key={s.key} className="flex items-center gap-3 px-4 py-3">
                            <Icon name="arrow-up" className="size-5 shrink-0 text-alert-text" />
                            <div className="min-w-0">
                              <p className="font-medium">
                                {tr(`${s.name} ficou mais caro`, `${s.name} got more expensive`)}
                              </p>
                              <p className="text-sm text-muted">
                                {tr(
                                  `De ${formatMoney(s.raise!.from_cents)} para ${formatMoney(s.amount_cents)}, desde ${monthInText(monthOf(s.raise!.on))}`,
                                  `From ${formatMoney(s.raise!.from_cents)} to ${formatMoney(s.amount_cents)}, since ${monthInText(monthOf(s.raise!.on))}`,
                                )}
                              </p>
                            </div>
                          </li>
                        ))}
                        {doubles.map((d) => (
                          <li key={d.key} className="flex items-center gap-3 py-3 pr-2 pl-4">
                            <Icon name="copy" className="size-5 shrink-0 text-alert-text" />
                            <div className="min-w-0 flex-1">
                              <p className="font-medium">
                                {tr(
                                  `${d.name} pode ter cobrado duas vezes`,
                                  `${d.name} may have charged you twice`,
                                )}
                              </p>
                              <p className="text-sm text-muted">
                                {formatMoney(d.amount_cents)}{' '}
                                {d.dates[0] === d.dates[1]
                                  ? tr(
                                      `em ${formatDayMonth(d.dates[0])}`,
                                      `on ${formatDayMonth(d.dates[0])}`,
                                    )
                                  : tr(
                                      `em ${formatDayMonth(d.dates[0])} e ${formatDayMonth(d.dates[1])}`,
                                      `on ${formatDayMonth(d.dates[0])} and ${formatDayMonth(d.dates[1])}`,
                                    )}
                              </p>
                            </div>
                            <IconButton
                              icon="close"
                              label={tr(`Está certo: ${d.name}`, `It's right: ${d.name}`)}
                              disabled={change.isPending}
                              onClick={() =>
                                dismiss(d.key, tr('Aviso removido.', 'Warning removed.'))
                              }
                            />
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </div>
                <div className="flex min-w-0 flex-col gap-5">
                  {monthly.length > 0 && (
                    <ul aria-label={tr('Todo mês', 'Every month')} className={listClass}>
                      {monthly.map(renderRow)}
                    </ul>
                  )}
                  {yearly.length > 0 && (
                    <section aria-labelledby="yearly-title">
                      <h2 id="yearly-title" className="mb-2 px-1 text-sm font-semibold text-muted">
                        {tr('Uma vez por ano', 'Once a year')}
                      </h2>
                      <ul aria-labelledby="yearly-title" className={listClass}>
                        {yearly.map(renderRow)}
                      </ul>
                    </section>
                  )}
                </div>
              </div>
            )}
          </QueryStatus>
        </QueryStatus>
      </QueryStatus>

      {creating && (
        <Dialog
          title={tr('Novo gasto fixo', 'New fixed expense')}
          onClose={() => setCreating(undefined)}
        >
          {/* Começa no mês da próxima cobrança: a última já está nos lançamentos. */}
          <RecurringForm
            kind="expense"
            month={monthOf(creating.next_on)}
            preset={creating}
            onDone={() => {
              setCreating(undefined);
              toast.show(tr('Fixo salvo.', 'Fixed expense saved.'));
            }}
          />
        </Dialog>
      )}
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
    </Page>
  );
}
