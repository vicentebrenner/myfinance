import type { ReactNode } from 'react';
import { Icon, type IconName } from '../../components/Icon';

/** Cartão no centro da tela. `icon`: resultado de uma ação (check, relógio). */
export function AuthCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-card sm:p-8">
        <div className={icon ? 'flex flex-col items-center text-center' : ''}>
          {icon && (
            <span className="mb-4 flex size-20 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Icon name={icon} className="size-10" />
            </span>
          )}
          <h1 className="mb-5 text-2xl font-bold">{title}</h1>
        </div>
        <div className={`flex flex-col gap-4 ${icon ? 'items-center text-center' : ''}`}>
          {children}
        </div>
      </div>
    </main>
  );
}
