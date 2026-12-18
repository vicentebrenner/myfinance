import type { ReactNode } from 'react';
import { formatMoney } from '../lib/money';

/** Um número com nome, dentro de um bloco cinza. No celular vira uma linha. */
export function Stat({
  label,
  cents,
  className = '',
  children,
}: {
  label: string;
  cents: number;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-2xl bg-fill/60 px-4 py-3 sm:flex-col sm:items-start">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`text-lg font-semibold tabular-nums ${className}`}>{formatMoney(cents)}</dd>
      {children && <dd className="w-full text-xs text-muted">{children}</dd>}
    </div>
  );
}
