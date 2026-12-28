import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useBlocker } from 'react-router';
import { tr } from '../lib/i18n';
import { IconButton } from './IconButton';

/** Janela modal. O clique fora não fecha depois que a pessoa digitou algo. */
export function Dialog({
  title,
  onClose,
  onBack,
  wide = false,
  children,
}: {
  title: string;
  onClose: () => void;
  onBack?: (() => void) | undefined;
  wide?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const typed = useRef(false);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    dialog.showModal?.();
    // O showModal foca o X; formulário começa no primeiro campo marcado.
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, []);
  // Voltar fecha a janela, em vez de trocar a página por trás dela.
  const blocker = useBlocker(({ historyAction }) => historyAction === 'POP');
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    blocker.reset();
    onClose();
  }, [blocker, onClose]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={(e) => {
        if (e.target === ref.current) onClose();
      }}
      onInput={() => (typed.current = true)}
      onPointerDown={(e) => {
        if (e.target === ref.current && !typed.current) onClose();
      }}
      className={`m-0 mt-auto max-h-[92dvh] w-full max-w-full animate-sheet scroll-pb-24 overflow-y-auto rounded-t-3xl bg-surface p-0 text-text shadow-float backdrop:bg-black/40 backdrop:backdrop-blur-md md:m-auto md:animate-pop md:rounded-3xl ${wide ? 'md:max-w-2xl' : 'md:max-w-md'}`}
    >
      <div className="p-5 pr-[max(1.25rem,env(safe-area-inset-right))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] md:p-6">
        <div className="mb-4 flex items-center gap-2">
          {onBack && (
            <IconButton
              icon="back"
              label={tr('Voltar', 'Back')}
              onClick={onBack}
              className="-ml-2"
            />
          )}
          <h2 id={titleId} className="flex-1 text-xl font-semibold">
            {title}
          </h2>
          <IconButton
            icon="close"
            label={tr('Fechar', 'Close')}
            onClick={onClose}
            className="-mr-2 bg-fill"
          />
        </div>
        {children}
      </div>
    </dialog>
  );
}
