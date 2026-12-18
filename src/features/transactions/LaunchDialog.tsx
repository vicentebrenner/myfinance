import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useToast } from '../../components/useToast';
import { errorMessage } from '../../lib/errors';
import { useDeleteTransaction, useRestoreTransaction, type Transaction } from './api';
import { TransactionForm } from './TransactionForm';
import { LaunchContext } from './useLaunch';
import { tr } from '../../lib/i18n';

interface Opened {
  key: number;
  initial?: Transaction | undefined;
}

/** Painel Lançar: sobe de baixo no celular e vira janela no computador. Cada abertura é um formulário novo. */
export function LaunchProvider({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState<Opened>();
  const toast = useToast();
  const remove = useDeleteTransaction();
  const restore = useRestoreTransaction();

  useEffect(() => {
    const dialog = ref.current;
    if (!opened || !dialog || dialog.open) return;
    dialog.showModal();
    // O showModal foca o primeiro botão; o Lançar começa com o teclado no Valor.
    dialog.querySelector<HTMLInputElement>('input[name="amount"]')?.focus();
  }, [opened]);

  const open = (initial?: Transaction) =>
    setOpened((old) => ({ key: (old?.key ?? 0) + 1, initial }));
  const close = () => ref.current?.close();

  /** Apaga na hora; o "Desfazer" recria o mesmo lançamento, com o mesmo id. */
  async function deleteWithUndo(row: Transaction) {
    await remove.mutateAsync(row.id);
    close();
    toast.show(tr('Lançamento apagado.', 'Transaction deleted.'), {
      label: tr('Desfazer', 'Undo'),
      onAction: () => restore.mutate(row, { onError: (e) => toast.show(errorMessage(e)) }),
    });
  }

  const title = opened?.initial
    ? tr('Editar lançamento', 'Edit transaction')
    : tr('Novo lançamento', 'New transaction');

  return (
    <LaunchContext.Provider value={{ open }}>
      {children}
      <dialog
        ref={ref}
        aria-labelledby="launch-title"
        onClose={() => setOpened(undefined)}
        className="m-0 mt-auto max-h-[90dvh] w-full max-w-full rounded-t-xl border border-border bg-surface p-5 text-text backdrop:bg-black/50 md:m-auto md:max-w-md md:rounded-xl"
      >
        {opened && (
          <>
            <div className="mb-4 flex items-center justify-between">
              <h2 id="launch-title" className="text-lg font-semibold">
                {title}
              </h2>
              <button
                type="button"
                aria-label={tr('Fechar', 'Close')}
                onClick={close}
                className="flex size-11 items-center justify-center rounded-md text-xl hover:bg-track"
              >
                ×
              </button>
            </div>
            <TransactionForm
              key={opened.key}
              initial={opened.initial}
              onDelete={opened.initial && (() => deleteWithUndo(opened.initial!))}
              onDone={() => {
                close();
                toast.show(tr('Lançamento salvo.', 'Transaction saved.'));
              }}
            />
          </>
        )}
      </dialog>
    </LaunchContext.Provider>
  );
}
