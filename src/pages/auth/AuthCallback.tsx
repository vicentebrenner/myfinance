import { useEffect, useState } from 'react';
import { Navigate } from 'react-router';
import { AuthCard } from '../../features/auth/AuthCard';
import { afterLoginPath, forgetAfterLogin } from '../../features/auth/client';
import { ExpiredLink } from '../../features/auth/ExpiredLink';
import { useCodeExchange } from '../../features/auth/useCodeExchange';

export function AuthCallback() {
  const exchange = useCodeExchange();
  const [next] = useState(afterLoginPath);
  useEffect(() => {
    if (exchange !== 'working') forgetAfterLogin();
  }, [exchange]);
  if (exchange === 'ok') return <Navigate to={next} replace />;
  return (
    <AuthCard title="Entrando">
      {exchange === 'working' ? (
        <p className="text-muted">Verificando o link…</p>
      ) : exchange === 'cancelled' ? (
        <ExpiredLink
          retryTo="/entrar"
          retryLabel="Tentar de novo"
          message="Você cancelou a entrada com o Google."
          hint="Você pode entrar com o Google de novo ou com e-mail e senha."
        />
      ) : (
        <ExpiredLink retryTo="/entrar" retryLabel="Ir para Entrar" />
      )}
    </AuthCard>
  );
}
