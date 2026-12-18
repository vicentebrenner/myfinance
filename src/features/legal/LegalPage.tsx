import type { ReactNode } from 'react';
import { lang, tr } from '../../lib/i18n';

export const CONTACT = 'vicentebrenner10@gmail.com';

export function LegalPage({
  title,
  version,
  children,
}: {
  title: string;
  version: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 leading-relaxed">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-1 text-sm text-muted">
        {tr(`Versão de ${version}`, `Version of ${version}`)}
      </p>
      <div className="mt-6 flex flex-col gap-4 [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5">
        {children}
        {lang === 'en' && (
          <p className="text-sm text-muted">
            If the two versions differ, the Portuguese one applies.
          </p>
        )}
      </div>
    </main>
  );
}
