import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { BigMoney } from '../components/BigMoney';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Dialog } from '../components/Dialog';
import { EmptyState } from '../components/EmptyState';
import { listClass } from '../components/listClass';
import { Menu } from '../components/Menu';
import { MonthPicker } from '../components/MonthPicker';
import { Page } from '../components/Page';
import { QueryStatus } from '../components/QueryStatus';
import { Segmented } from '../components/Segmented';
import { useToast } from '../components/useToast';
import {
  useBillPurchases,
  useCardBills,
  useCards,
  useDeleteCard,
  usePayBill,
  type Bill,
  type CreditCard,
} from '../features/cards/api';
import { billStatusText, currentBill } from '../features/cards/billText';
import { CardForm } from '../features/cards/CardForm';
import { useCategoryMap } from '../features/categories/api';
import { TransactionRow } from '../features/transactions/TransactionRow';
import { useLaunch } from '../features/transactions/useLaunch';
import { monthOf, todaySP } from '../lib/dates';
import { errorMessage } from '../lib/errors';
import { tr } from '../lib/i18n';
import { formatMoney } from '../lib/money';

/** Faturas dos cartões: o que já foi comprado, quando fecha e quando vence. */
export function Cards() {
  const cards = useCards();
  const bills = useCardBills();
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<'new' | 'edit' | 'delete'>();
  const list = cards.data ?? [];
  const card = list.find((c) => c.id === params.get('cartao')) ?? list[0];
  const ofCard = (bills.data ?? []).filter((b) => b.card_id === card?.id);
  const asked = params.get('mes') ?? '';
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked)
    ? `${asked}-01`
    : (currentBill(ofCard)?.month ?? monthOf(todaySP()));
  const close = () => setDialog(undefined);

  return (
    <Page
      title={tr('Cartões', 'Cards')}
      description={tr(
        'As compras contam no mês em que foram feitas. Pagar a fatura não conta de novo.',
        'Purchases count in the month they were made. Paying the bill does not count again.',
      )}
      back={{ to: '/planejamento', label: tr('Voltar para Planejamento', 'Back to Planning') }}
      actions={
        card && (
          <>
            <MonthPicker
              month={month}
              onChange={(m) =>
                setParams({ cartao: card.id, mes: m.slice(0, 7) }, { replace: true })
              }
            />
            <Button variant="secondary" icon="plus" onClick={() => setDialog('new')}>
              {tr('Novo cartão', 'New card')}
            </Button>
          </>
        )
      }
    >
      <QueryStatus query={cards}>
        <QueryStatus query={bills}>
          {!card ? (
            <Card>
              <EmptyState
                icon="card"
                title={tr('Nenhum cartão cadastrado.', 'No cards yet.')}
                text={tr(
                  'Com o cartão aqui, você vê a fatura crescendo e é avisado antes do vencimento.',
                  'Add your card to watch the bill grow and get a reminder before it is due.',
                )}
              >
                <Button icon="plus" onClick={() => setDialog('new')}>
                  {tr('Adicionar cartão', 'Add a card')}
                </Button>
              </EmptyState>
            </Card>
          ) : (
            <>
              {list.length > 1 && (
                <Segmented
                  label={tr('Cartão', 'Card')}
                  value={card.id}
                  options={list.map((c) => ({ value: c.id, label: c.name }))}
                  onChange={(id) => setParams({ cartao: id }, { replace: true })}
                />
              )}
              <BillView
                card={card}
                bill={ofCard.find((b) => b.month === month)}
                onEdit={() => setDialog('edit')}
                onDelete={() => setDialog('delete')}
              />
            </>
          )}
        </QueryStatus>
      </QueryStatus>

      {(dialog === 'new' || (dialog === 'edit' && card)) && (
        <Dialog
          title={
            dialog === 'new' ? tr('Novo cartão', 'New card') : tr('Editar cartão', 'Edit card')
          }
          onClose={close}
        >
          <CardForm
            initial={dialog === 'edit' ? card : undefined}
            onDone={(id) => {
              close();
              setParams({ cartao: id }, { replace: true });
            }}
          />
        </Dialog>
      )}
      {dialog === 'delete' && card && <DeleteCard card={card} onClose={close} />}
    </Page>
  );
}

function BillView({
  card,
  bill,
  onEdit,
  onDelete,
}: {
  card: CreditCard;
  bill: Bill | undefined;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const purchases = useBillPurchases(bill);
  const categories = useCategoryMap();
  const launch = useLaunch();
  const pay = usePayBill();
  const toast = useToast();
  const rows = purchases.data ?? [];
  const after =
    bill?.status === 'paid' && bill.paid_cents !== null ? bill.total_cents - bill.paid_cents : 0;

  const setPaid = (paid: boolean) =>
    pay.mutate(
      { bill: bill!, paid },
      {
        onSuccess: () => {
          if (paid) toast.show(tr('Fatura paga.', 'Bill paid.'));
        },
        onError: (e) => toast.show(errorMessage(e)),
      },
    );

  return (
    <>
      <Card aria-labelledby="bill-title">
        <div className="-mt-2 -mr-2 flex items-center justify-between gap-3">
          <h2 id="bill-title" className="min-w-0 truncate text-sm font-medium text-muted">
            {tr(`Fatura ${card.name}`, `${card.name} bill`)}
          </h2>
          <Menu
            label={tr(`Opções do cartão ${card.name}`, `${card.name} card options`)}
            items={[
              { label: tr('Editar cartão', 'Edit card'), icon: 'pencil', onSelect: onEdit },
              {
                label: tr('Excluir cartão', 'Delete card'),
                icon: 'trash',
                danger: true,
                onSelect: onDelete,
              },
            ]}
          />
        </div>
        <BigMoney cents={bill?.total_cents ?? 0} />
        {bill && (
          <p
            className={`text-sm ${bill.status === 'late' ? 'font-medium text-danger' : 'text-muted'}`}
          >
            {billStatusText(bill)}
          </p>
        )}
        {bill && (bill.status === 'closed' || bill.status === 'late') && (
          <Button icon="check" className="mt-4" busy={pay.isPending} onClick={() => setPaid(true)}>
            {tr('Marcar como paga', 'Mark as paid')}
          </Button>
        )}
        {after > 0 && (
          <p className="mt-2 text-sm font-medium text-alert-text">
            {tr(
              `Entraram ${formatMoney(after)} depois que você marcou como paga.`,
              `${formatMoney(after)} came in after you marked it as paid.`,
            )}
          </p>
        )}
        {bill?.status === 'paid' && (
          <Button
            small
            variant="plain"
            className="mt-2 -ml-4"
            busy={pay.isPending}
            onClick={() => setPaid(false)}
          >
            {tr('Desfazer pagamento', 'Undo payment')}
          </Button>
        )}
      </Card>
      {!bill || bill.purchases === 0 ? (
        <Card>
          <EmptyState
            compact
            icon="receipt"
            title={tr('Nenhuma compra nesta fatura.', 'No purchases in this bill.')}
            text={tr(
              'Ao lançar um gasto, escolha o cartão em "Pago com". Ou importe a fatura em Lançamentos.',
              'When you add an expense, pick the card in "Paid with". Or import the bill in Transactions.',
            )}
          />
        </Card>
      ) : (
        <QueryStatus query={purchases}>
          <ul aria-label={tr('Compras', 'Purchases')} className={listClass}>
            {rows.map((t) => (
              <TransactionRow
                key={t.id}
                transaction={t}
                category={categories.get(t.category_id ?? '')}
                showDate
                onOpen={() => launch.open(t)}
              />
            ))}
          </ul>
        </QueryStatus>
      )}
    </>
  );
}

function DeleteCard({ card, onClose }: { card: CreditCard; onClose: () => void }) {
  const remove = useDeleteCard();
  const toast = useToast();
  return (
    <Dialog title={tr(`Excluir ${card.name}?`, `Delete ${card.name}?`)} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p>
          {tr(
            'As compras continuam nos lançamentos, sem o cartão. As faturas somem.',
            'The purchases stay in your transactions, without the card. The bills go away.',
          )}
        </p>
        <div className="flex gap-2 [&>*]:flex-1">
          <Button variant="secondary" onClick={onClose}>
            {tr('Cancelar', 'Cancel')}
          </Button>
          <Button
            variant="danger"
            busy={remove.isPending}
            onClick={() =>
              remove.mutate(card.id, {
                onSuccess: onClose,
                onError: (e) => toast.show(errorMessage(e)),
              })
            }
          >
            {tr('Excluir', 'Delete')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
