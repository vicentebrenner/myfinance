import type { UseQueryResult } from '@tanstack/react-query';
import { Alert } from '../../components/Alert';
import { errorMessage } from '../../lib/errors';
import type { Category } from './api';

/**
 * O que mostrar no lugar das categorias quando não há opção para escolher:
 * erro, sem conexão (a busca fica pausada offline), carregando ou nenhuma ativa.
 */
export function CategoriesNotice({
  query,
  count,
}: {
  query: UseQueryResult<Category[]>;
  count: number;
}) {
  if (query.isError)
    return (
      <Alert tone="error">
        {errorMessage(query.error)}{' '}
        <button type="button" className="underline" onClick={() => query.refetch()}>
          Tentar de novo
        </button>
      </Alert>
    );
  if (query.isPending && query.fetchStatus === 'paused')
    return (
      <Alert tone="error">
        Sem conexão: as categorias ainda não carregaram. Tente de novo online.
      </Alert>
    );
  if (query.isPending)
    return (
      <div
        aria-busy="true"
        aria-label="Carregando categorias"
        className="h-9 animate-pulse rounded bg-track"
      />
    );
  if (count === 0)
    return (
      <p className="text-sm text-muted">Nenhuma categoria ativa. Crie uma em Mais › Categorias.</p>
    );
  return null;
}
