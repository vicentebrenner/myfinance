import { useEffect, useId, useRef, type ReactNode } from 'react';
import { tr } from '../lib/i18n';

/**
 * Janela modal: sobe de baixo no celular e fica no centro no computador.
 * Abre ao montar; fechar (Esc ou "Fechar") chama `onClose`, e o pai a desmonta.
 */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal?.();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-0 mt-auto max-h-[90dvh] w-full max-w-full rounded-t-xl border border-border bg-surface p-5 text-text backdrop:bg-black/50 md:m-auto md:max-w-md md:rounded-xl"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        <button
          type="button"
          aria-label={tr('Fechar', 'Close')}
          onClick={onClose}
          className="flex size-11 items-center justify-center rounded-md text-xl hover:bg-track"
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
