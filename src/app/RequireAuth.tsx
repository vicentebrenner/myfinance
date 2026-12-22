import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { ProfileLangSync } from '../features/profile/ProfileLangSync';
import { isKnownDevice, rememberDevice } from './knownDevice';
import { useSession } from './session';
import { tr } from '../lib/i18n';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  const location = useLocation();
  const realUser = !!session && !session.user.demo;
  useEffect(() => {
    if (realUser) rememberDevice();
  }, [realUser]);

  if (loading) {
    return (
      <div
        aria-busy="true"
        aria-label={tr('Carregando', 'Loading')}
        className="mx-auto max-w-3xl px-5 py-10"
      >
        <div className="h-6 w-40 animate-pulse rounded bg-border" />
      </div>
    );
  }
  if (!session) {
    if (!isKnownDevice()) return <Navigate to="/" replace />;
    return (
      <Navigate
        to="/entrar"
        state={{ from: location.pathname + location.search + location.hash }}
        replace
      />
    );
  }
  return (
    <>
      <ProfileLangSync />
      {children}
    </>
  );
}
