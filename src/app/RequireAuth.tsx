import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useSession } from './session';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  const location = useLocation();

  if (loading) {
    return (
      <div aria-busy="true" aria-label="Carregando" className="mx-auto max-w-3xl px-5 py-10">
        <div className="h-6 w-40 animate-pulse rounded bg-border" />
      </div>
    );
  }
  if (!session) {
    return (
      <Navigate
        to="/entrar"
        state={{ from: location.pathname + location.search + location.hash }}
        replace
      />
    );
  }
  return children;
}
