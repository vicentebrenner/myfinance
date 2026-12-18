import type { ReactNode } from 'react';
import { BASENAME } from '../../app/basename';
import { tr } from '../../lib/i18n';
import { AppPreview } from '../landing/AppPreview';

/** Entrar e Criar conta: formulário de um lado e o app do outro; no celular, só o formulário. */
export function AuthSplit({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid flex-1 lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-card sm:p-8">
          <h1 className="mb-5 text-2xl font-bold">{title}</h1>
          <div className="flex flex-col gap-4">{children}</div>
        </div>
      </div>
      <div className="hidden flex-col items-center justify-center gap-8 bg-primary-btn p-10 text-on-primary lg:flex">
        <AppPreview />
        <p className="max-w-sm text-center text-2xl font-semibold">
          {tr(
            'Saiba quanto vai sobrar antes do mês acabar.',
            'Know what will be left before the month ends.',
          )}
        </p>
      </div>
    </main>
  );
}

export function Or() {
  return (
    <div className="flex items-center gap-3 text-sm text-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
      {tr('ou', 'or')}
    </div>
  );
}

/** Link para os documentos, em outra aba para não perder o que já foi digitado. */
export function LegalLinks({ before, short = false }: { before: string; short?: boolean }) {
  const link = 'font-medium text-primary hover:underline';
  return (
    <>
      {before}
      <a href={`${BASENAME}/termos`} target="_blank" rel="noreferrer" className={link}>
        {short ? tr('Termos', 'Terms') : tr('Termos de Uso', 'Terms of Use')}
      </a>
      {tr(' e a ', ' and the ')}
      <a href={`${BASENAME}/privacidade`} target="_blank" rel="noreferrer" className={link}>
        {tr('Privacidade', 'Privacy Policy')}
      </a>
    </>
  );
}
