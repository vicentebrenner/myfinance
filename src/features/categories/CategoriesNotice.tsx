import type { UseQueryResult } from '@tanstack/react-query';
import { Alert } from '../../components/Alert';
import { errorMessage } from '../../lib/errors';
import type { Category } from './api';
import { tr } from '../../lib/i18n';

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
          {tr('Tentar de novo', 'Try again')}
        </button>
      </Alert>
    );
  if (query.isPending && query.fetchStatus === 'paused')
    return (
      <Alert tone="error">
        {tr(
          'Sem conexão: as categorias ainda não carregaram. Tente de novo online.',
          "No connection: the categories haven't loaded yet. Try again when you're online.",
        )}
      </Alert>
    );
  if (query.isPending)
    return (
      <div
        aria-busy="true"
        aria-label={tr('Carregando categorias', 'Loading categories')}
        className="h-9 animate-pulse rounded bg-track"
      />
    );
  if (count === 0)
    return (
      <p className="text-sm text-muted">
        {tr(
          'Nenhuma categoria ativa. Crie uma em Configurações › Categorias.',
          'No active categories. Create one in Settings › Categories.',
        )}
      </p>
    );
  return null;
}
