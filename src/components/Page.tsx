import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon } from './Icon';
import { useTitle } from './useTitle';

/** Moldura das telas logadas: título grande, descrição curta e ações na mesma linha. */
export function Page({
  title,
  tabTitle = title,
  description,
  back,
  actions,
  children,
}: {
  title: string;
  /** Quando o título da tela não diz qual é a página. */
  tabTitle?: string;
  description?: string | undefined;
  back?: { to: string; label: string } | undefined;
  actions?: ReactNode;
  children: ReactNode;
}) {
  useTitle(tabTitle);
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 md:py-9">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 grow basis-48 items-center gap-2">
          {back && (
            <Link
              to={back.to}
              aria-label={back.label}
              title={back.label}
              className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full text-primary hover:bg-fill"
            >
              <Icon name="back" />
            </Link>
          )}
          <div className="min-w-0">
            <h1 className="text-[1.75rem] leading-tight font-bold break-words md:text-4xl">
              {title}
            </h1>
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
          </div>
        </div>
        {actions && (
          // Com o seletor de mês, as ações ocupam uma linha inteira no celular.
          <div className="flex flex-wrap items-center gap-3 max-[350px]:gap-2 max-sm:has-[[data-month-picker]]:w-full">
            {actions}
          </div>
        )}
      </header>
      {children}
    </main>
  );
}
