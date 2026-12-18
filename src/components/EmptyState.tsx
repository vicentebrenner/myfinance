import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

/** Tela ou bloco sem dados: ícone grande, uma frase e o que fazer. */
export function EmptyState({
  icon,
  title,
  text,
  children,
  compact = false,
}: {
  icon: IconName;
  title: string;
  text?: string;
  children?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center gap-3 text-center ${compact ? 'py-4' : 'py-12'}`}>
      <span
        className={`flex items-center justify-center rounded-full bg-primary-soft text-primary ${compact ? 'size-14' : 'size-24'}`}
      >
        <Icon name={icon} className={compact ? 'size-7' : 'size-12'} />
      </span>
      <p className={compact ? 'font-medium' : 'text-xl font-semibold'}>{title}</p>
      {text && <p className="max-w-sm text-sm text-muted">{text}</p>}
      {children && <div className="mt-1 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
