import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from './Icon';

/** Título de um card, com o caminho para a tela completa à direita. */
export function CardTitle({
  id,
  children,
  link,
}: {
  id: string;
  children: ReactNode;
  link?: { to: string; label: string };
}) {
  return (
    <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
      <h2 id={id} className="text-lg font-semibold">
        {children}
      </h2>
      {link && (
        <Link
          to={link.to}
          className="-mr-2 flex min-h-9 shrink-0 items-center gap-0.5 rounded-full bg-primary-soft py-1 pr-2 pl-3.5 text-sm font-medium text-primary hover:brightness-97 dark:hover:brightness-115"
        >
          {link.label}
          <Icon name="right" className="size-4" />
        </Link>
      )}
    </div>
  );
}
