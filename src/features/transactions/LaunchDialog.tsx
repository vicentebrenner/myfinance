import { useState, type ReactNode } from 'react';
import { Dialog } from '../../components/Dialog';
import { useToast } from '../../components/useToast';
import { errorMessage } from '../../lib/errors';
import { tr } from '../../lib/i18n';
import { useDeleteTransaction, useRestoreTransaction, type Transaction } from './api';
import { TransactionForm } from './TransactionForm';
import { LaunchContext } from './useLaunch';

/** Pop-up Lançar, aberto de qualquer tela. */
export function LaunchProvider({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState<{ initial: Transaction | undefined }>();
  const toast = useToast();
  const remove = useDeleteTransaction();
  const restore = useRestoreTransaction();
  const initial = opened?.initial;
  const close = () => setOpened(undefined);

  /** Apaga na hora; o "Desfazer" recria o mesmo lançamento, com o mesmo id. */
  async function deleteWithUndo(row: Transaction) {
    await remove.mutateAsync(row.id);
    close();
    toast.show(tr('Lançamento apagado.', 'Transaction deleted.'), {
      label: tr('Desfazer', 'Undo'),
      onAction: () => restore.mutate(row, { onError: (e) => toast.show(errorMessage(e)) }),
    });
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
            onDelete={initial && (() => deleteWithUndo(initial))}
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
