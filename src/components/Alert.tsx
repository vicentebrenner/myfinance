import type { ReactNode } from 'react';

/** O erro fica no topo do formulário; quem tocou em Salvar lá embaixo precisa ver. */
function reveal(el: HTMLElement | null) {
  if (el?.closest('form, dialog')) el.scrollIntoView?.({ block: 'nearest' });
}

export function Alert({ tone, children }: { tone: 'error' | 'success'; children: ReactNode }) {
  const color = tone === 'error' ? 'border-danger text-danger' : 'border-primary text-text';
  return (
    <div
      ref={tone === 'error' ? reveal : undefined}
      role={tone === 'error' ? 'alert' : 'status'}
      className={`scroll-mt-24 rounded-md border px-3 py-2 text-sm ${color}`}
    >
      {children}
    </div>
  );
}
