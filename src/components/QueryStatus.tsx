import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { OFFLINE } from '../features/auth/authErrors';
import { errorMessage } from '../lib/errors';
import { Alert } from './Alert';
import { tr } from '../lib/i18n';

export type QueryLike = Pick<
  UseQueryResult,
  'isPending' | 'isError' | 'error' | 'fetchStatus' | 'refetch'
>;

/** Estados de uma consulta: carregando, sem conexão, erro com "Tentar de novo" e, por fim, o conteúdo. */
export function QueryStatus({
  query,
  reserve = '',
  children,
}: {
  query: QueryLike;
  /** Altura mínima enquanto carrega, para o que vem embaixo não pular. */
  reserve?: string;
  children: ReactNode;
}) {
  const retry = (
    <button type="button" className="ml-1 underline" onClick={() => void query.refetch()}>
      {tr('Tentar de novo', 'Try again')}
    </button>
  );
  if (query.isPending && query.fetchStatus === 'paused') {
    return (
      <Alert tone="error">
        {OFFLINE}
        {retry}
      </Alert>
    );
  }
  if (query.isPending) {
    return (
      <div data-testid="skeleton" aria-busy="true" className={`flex flex-col gap-2 ${reserve}`}>
        <div className="h-12 animate-pulse rounded bg-track" />
        <div className="h-12 animate-pulse rounded bg-track" />
        <div className="h-12 animate-pulse rounded bg-track" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <Alert tone="error">
        {errorMessage(query.error)}
        {retry}
      </Alert>
    );
  }
  return <>{children}</>;
}
