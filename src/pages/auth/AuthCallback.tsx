import { useEffect, useState } from 'react';
import { Navigate } from 'react-router';
import { AuthCard } from '../../features/auth/AuthCard';
import { afterLoginPath, forgetAfterLogin } from '../../features/auth/client';
import { ExpiredLink } from '../../features/auth/ExpiredLink';
import { useCodeExchange } from '../../features/auth/useCodeExchange';
import { tr } from '../../lib/i18n';

export function AuthCallback() {
  const exchange = useCodeExchange();
  const [next] = useState(afterLoginPath);
  useEffect(() => {
    if (exchange !== 'working') forgetAfterLogin();
  }, [exchange]);
  if (exchange === 'ok') return <Navigate to={next} replace />;
  return (
    <AuthCard title={tr('Entrando', 'Signing in')}>
      {exchange === 'working' ? (
        <p className="text-muted">{tr('Verificando o link…', 'Checking the link…')}</p>
      ) : exchange === 'cancelled' ? (
        <ExpiredLink
          retryTo="/entrar"
          retryLabel={tr('Tentar de novo', 'Try again')}
          message={tr(
            'Você cancelou a entrada com o Google.',
            'You canceled signing in with Google.',
          )}
          hint={tr(
            'Você pode entrar com o Google de novo ou com e-mail e senha.',
            'You can sign in with Google again or with your email and password.',
          )}
        />
      ) : (
        <ExpiredLink retryTo="/entrar" retryLabel={tr('Ir para Entrar', 'Go to Sign in')} />
      )}
    </AuthCard>
  );
}
