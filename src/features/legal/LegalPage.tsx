import type { ReactNode } from 'react';

export const CONTACT = 'vicentebrenner10@gmail.com';
export const LEGAL_VERSION = '17 de dezembro de 2026';

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 leading-relaxed">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-1 text-sm text-muted">Versão de {LEGAL_VERSION}</p>
      <div className="mt-6 flex flex-col gap-4 [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </main>
  );
}
