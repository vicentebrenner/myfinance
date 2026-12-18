import type { ReactNode } from 'react';

/** Tela de aviso no centro: página não encontrada, erro ou sem internet. */
export function Message({
  art,
  title,
  text,
  children,
}: {
  art: ReactNode;
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-[80dvh] flex-1 flex-col items-center justify-center gap-4 px-4 py-10 text-center">
      <div aria-hidden="true" className="text-primary">
        {art}
      </div>
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="max-w-md text-lg text-muted">{text}</p>
      <div className="mt-2 flex flex-col items-center gap-2">{children}</div>
    </main>
  );
}
