import type { ReactNode } from 'react';

export function Alert({ tone, children }: { tone: 'error' | 'success'; children: ReactNode }) {
  const color = tone === 'error' ? 'border-danger text-danger' : 'border-primary text-text';
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-md border px-3 py-2 text-sm ${color}`}
    >
      {children}
    </div>
  );
}
