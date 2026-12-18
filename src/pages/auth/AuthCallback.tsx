import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { buttonClass } from '../../components/buttonClass';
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
  if (exchange === 'half')
    return (
      <AuthCard icon="mail" title={tr('Falta um link', 'One link to go')}>
        <p className="text-muted">
          {tr(
            'Agora abra o link que enviamos para o outro e-mail. A troca só vale depois dos dois.',
            'Now open the link we sent to your other email. The change only happens after both.',
          )}
        </p>
      </AuthCard>
    );
  // O Supabase confirma o e-mail antes de mandar para cá; só o login depende do navegador do cadastro.
  if (exchange === 'elsewhere')
    return (
      <AuthCard icon="check" title={tr('E-mail confirmado', 'Email confirmed')}>
        <p className="text-muted">
          {tr(
            'Agora é só entrar com sua senha, aqui ou onde você criou a conta.',
            'Now just sign in with your password, here or where you created the account.',
          )}
        </p>
        <Link to="/entrar" className={buttonClass()}>
          {tr('Ir para Entrar', 'Go to Sign in')}
        </Link>
      </AuthCard>
    );
  return (
    <AuthCard title={tr('Entrando', 'Signing in')}>
      {exchange === 'working' ? (
        <p className="text-muted">{tr('Verificando o link…', 'Checking the link…')}</p>
      ) : exchange === 'cancelled' ? (
        <ExpiredLink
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
        <ExpiredLink />
      )}
    </AuthCard>
  );
}
