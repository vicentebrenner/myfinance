import { useState, type ReactNode } from 'react';
import { Dialog } from '../../components/Dialog';
import { useToast } from '../../components/useToast';
import { errorMessage } from '../../lib/errors';
import { tr } from '../../lib/i18n';
import {
  useDeletePurchase,
  useDeleteTransaction,
  useRestoreTransaction,
  type Transaction,
} from './api';
import { TransactionForm } from './TransactionForm';
import { LaunchContext } from './useLaunch';

export function LaunchProvider({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState<{ initial: Transaction | undefined }>();
  const toast = useToast();
  const remove = useDeleteTransaction();
  const removeAll = useDeletePurchase();
  const restore = useRestoreTransaction();
  const initial = opened?.initial;
  const close = () => setOpened(undefined);

  /** Apaga na hora; o "Desfazer" recria os mesmos lançamentos, com os mesmos ids. */
  function deleted(text: string, rows: Transaction[]) {
    close();
    toast.show(text, {
      label: tr('Desfazer', 'Undo'),
      onAction: () => restore.mutate(rows, { onError: (e) => toast.show(errorMessage(e)) }),
    });
  }

  async function deleteOne(row: Transaction) {
    await remove.mutateAsync(row.id);
    deleted(tr('Lançamento apagado.', 'Transaction deleted.'), [row]);
  }

  async function deletePurchase(id: string) {
    const rows = await removeAll.mutateAsync(id);
    deleted(tr('Parcelas apagadas.', 'Installments deleted.'), rows);
  }

  return (
    <LaunchContext.Provider value={{ open: (row) => setOpened({ initial: row }) }}>
      {children}
      {opened && (
        <Dialog
          title={
            initial
              ? tr('Editar lançamento', 'Edit transaction')
              : tr('Novo lançamento', 'New transaction')
          }
          onClose={close}
        >
          <TransactionForm
            initial={initial}
            onDelete={initial && (() => deleteOne(initial))}
            onDeleteAll={
              initial?.purchase_id ? () => deletePurchase(initial.purchase_id!) : undefined
            }
            onDone={() => {
              close();
              toast.show(tr('Lançamento salvo.', 'Transaction saved.'));
            }}
          />
        </Dialog>
      )}
    </LaunchContext.Provider>
  );
}
