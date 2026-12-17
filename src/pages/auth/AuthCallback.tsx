import { Navigate } from 'react-router';
import { AuthCard } from '../../features/auth/AuthCard';
import { ExpiredLink } from '../../features/auth/ExpiredLink';
import { useCodeExchange } from '../../features/auth/useCodeExchange';

export function AuthCallback() {
  const exchange = useCodeExchange();
  if (exchange === 'ok') return <Navigate to="/inicio" replace />;
  return (
    <AuthCard title="Entrando">
      {exchange === 'working' ? (
        <p className="text-muted">Verificando o link…</p>
      ) : (
        <ExpiredLink retryTo="/entrar" retryLabel="Ir para Entrar" />
      )}
    </AuthCard>
  );
}
